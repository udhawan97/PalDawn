// Keep at most one expensive anatomy frame in flight. Poll without waiting on
// the GPU, leaving the main thread available for Pause, picking and navigation.
export class FramePacing {
  private pending: WebGLSync | null = null
  private submittedAt = 0
  private resumeAt = 0

  private readonly gl: WebGL2RenderingContext
  constructor(gl: WebGL2RenderingContext) { this.gl = gl }

  submitted(start: number) {
    this.submittedAt = start
    this.pending = this.gl.fenceSync(this.gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
  }

  ready(now: number) {
    if (this.pending) {
      if (this.gl.clientWaitSync(this.pending, 0, 0) === this.gl.TIMEOUT_EXPIRED) return false
      this.dispose()
      // A software renderer can occupy a whole event loop turn for seconds.
      // Give input a turn after a slow draw, without reducing mesh resolution.
      const elapsed = now - this.submittedAt
      if (elapsed > 100) this.resumeAt = now + Math.min(750, elapsed / 2)
    }
    return now >= this.resumeAt
  }

  dispose() {
    if (this.pending) this.gl.deleteSync(this.pending)
    this.pending = null
  }
}
