import type { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'

export function orbitKeys(event: KeyboardEvent, controls: OrbitControls) {
  if (event.metaKey || event.ctrlKey || event.altKey) return false
  const { key } = event
  const x = key === 'ArrowLeft' ? 1 : key === 'ArrowRight' ? -1 : 0
  const y = key === 'ArrowUp' ? 1 : key === 'ArrowDown' ? -1 : 0
  if (!x && !y && key !== '+' && key !== '=' && key !== '-') return false
  event.preventDefault()
  event.stopPropagation()
  if (!x && !y) {
    if (key === '-') controls.dollyOut(.86)
    else controls.dollyIn(.86)
  } else if (!controls.enableRotate) controls.pan(x * 24, y * 24)
  else if (x) controls.rotateLeft(x * .18)
  else controls.rotateUp(y * .18)
  controls.update()
  return true
}
