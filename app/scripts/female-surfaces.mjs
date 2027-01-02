import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { gunzipSync } from 'node:zlib'
import { gzipSync } from 'three/addons/libs/fflate.module.js'

const digest = data => createHash('sha256').update(data).digest('hex')
const asset = name => readFileSync(new URL('../../pipeline/anatomy/' + name, import.meta.url))
export const surfacePin = '6b8bd28dbabcaf8f8cd969284d2f6d22f65fc7050d05ec0676573de4db45eeed'
export const credits = asset('CREDITS.md')

// Pack by source so excluding male fits also excludes those bytes from downloads.
// Retain the original study keys and membership even when the geometry changes.
export function replaceSurfaces(pack, model, native, buffers) {
  const metadata = asset('surfaces.json')
  assert.equal(digest(metadata), surfacePin)
  const { parts: updates, sha256 } = JSON.parse(metadata)
  const compressed = asset('surfaces.bin.gz')
  assert.equal(digest(compressed), sha256)
  const data = gunzipSync(compressed, { maxOutputLength: 16 * 1024 * 1024 })
  const additions = model.parts.slice(native.parts.length)
  for (const p of additions) {
    const update = updates[p.id]
    if (!update) continue
    Object.assign(p, update)
    if (p.graft === 'denver') p.system = 'muscular'
    if (p.graft === 'hra-1.10' && /045[67]/.test(p.sourcePart)) p.system = 'digestive'
  }
  assert.equal(additions.filter(p => updates[p.id]).length, Object.keys(updates).length)
  model.chunks = [...native.chunks]
  let pieces = [], bytes = 0
  function flush() {
    if (!bytes) return
    const bin = Buffer.concat(pieces)
    const gzip = gzipSync(bin, { mtime: 0 })
    const url = '/models/female-' + model.chunks.length + '.bin'
    writeFileSync(join(pack, url), bin)
    writeFileSync(join(pack, url + '.gz'), gzip)
    model.chunks.push({ url, bytes, gzip: url + '.gz', gzipBytes: gzip.length })
    pieces = []
    bytes = 0
  }
  for (const male of [false, true]) {
    for (const p of additions.filter(p => (p.graft === 'bp3d-male') === male)) {
      const buffer = updates[p.id] ? data : buffers[p.chunk - native.chunks.length]
      const end = p.indices + p.indexCount * 4
      assert.ok(p.positions < p.normals && p.normals < p.indices && end <= buffer.length)
      const slice = buffer.subarray(p.positions, end)
      if (bytes + slice.length > 5_000_000) flush()
      const shift = bytes - p.positions
      p.positions += shift
      p.normals += shift
      p.indices += shift
      p.chunk = model.chunks.length
      pieces.push(slice)
      bytes += slice.length
    }
    flush()
    if (!male) {
      const parts = model.parts.filter(p => p.graft !== 'bp3d-male')
      const ids = new Set(parts.map(p => p.id))
      const concepts = model.concepts.filter(c => c.elements.every(id => ids.has(id)))
      const female = { ...native, source: 'HRA, Visible Human Female and female CT', scope: 'Partial coverage with approximate registration.',
        parts, concepts, chunks: model.chunks, triangles: triangles(parts) }
      writeFileSync(join(pack, 'models/atlas-female-only.json'), JSON.stringify(female))
      console.log('Female sources only:', parts.length, 'meshes,', concepts.length, 'concepts')
    }
  }
  model.triangles = triangles(model.parts)
  model.source = 'HRA, Visible Human Female and female CT with supplemental BodyParts3D layers'
  model.scope = 'Approximate registration. Only parts marked bp3d-male use male reference geometry.'
  writeFileSync(join(pack, 'models/atlas-female-fitted.json'), JSON.stringify(model))
}

const triangles = parts => parts.reduce((total, part) => total + part.indexCount / 3, 0)
