import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { packReady } from './anatomy-pack.mjs'

const [major, minor] = process.versions.node.split('.').map(Number)
if (major < 22 || (major === 22 && minor < 12)) throw new Error('PalDawn needs Node.js 22.12 or newer.')

const npm = process.env.npm_execpath
if (spawnSync(process.execPath, [npm, 'ls', '--all', '--include=dev'], { stdio: 'ignore' }).status !== 0) {
  console.log('Installing the dependencies locked for PalDawn…')
  execFileSync(process.execPath, [npm, 'ci', '--include=dev', '--no-audit', '--no-fund'], { stdio: 'inherit' })
}

if (!packReady()) {
  console.log('Preparing both reference models and reading links. This needs internet access, Git and curl…')
  execFileSync(process.execPath, [npm, 'run', 'anatomy:prepare'], { stdio: 'inherit' })
  assert.ok(packReady(), 'The downloaded anatomy files do not match the pinned references. Lab startup stopped.')
}

process.env.PALDAWN_ANATOMY_PREVIEW = '1'
const { createServer } = await import('vite')
const server = await createServer({ base: '/PalDawn/', server: { host: '127.0.0.1', port: 4318, open: true } })
await server.listen()
console.log('Anatomy Lab is running at ' + server.resolvedUrls.local[0])
console.log('Keep this window open. Press Control+C to stop the lab.')
