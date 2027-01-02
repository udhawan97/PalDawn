import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { gunzipSync } from 'node:zlib'
import { gzipSync } from 'three/addons/libs/fflate.module.js'

const digest = data => createHash('sha256').update(data).digest('hex')
const asset = name => readFileSync(new URL('../../pipeline/anatomy/' + name, import.meta.url))
export const surfacePin = '5939e0f58d76c13cc18762f8e2961b1d9b8875f22cb65ef1ae34a55696b5008d'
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
    // The source lists four pairs of muscles with the bones.
    if (/^G_FJ(1409|1411|1504|1532)M?$/.test(p.id)) p.system = 'muscular'
    const update = updates[p.id]
    if (!update) continue
    Object.assign(p, update)
    if (p.graft === 'denver') p.system = 'muscular'
    if (p.graft === 'hra-1.10' && /045[67]/.test(p.sourcePart)) p.system = 'digestive'
  }
  assert.equal(additions.filter(p => updates[p.id]).length, Object.keys(updates).length)
  // The original FMA18886 group also includes three fitted tributaries.
  // Preserve it for saved studies and give the CT trunk its own direct card.
  const trunk = additions.find(p => p.id === 'G_FJ3484')
  trunk.conceptId = 'PalDawn:iliac-vein-left'
  model.concepts.push({ id: trunk.conceptId, name: 'Left external iliac vein (main segment)', elements: [trunk.id] })
  const region = (key, name, keys, hra = []) => {
    const elements = [...keys.map(k => 'G_FJ' + k), ...hra.map(k => 'VH_F_' + k)]
    model.concepts.push({ id: 'Region:' + key, name, elements })
  }
  region('neck', 'Neck muscles and vessels',
    [1573,1595,1570,1592,1571,1593,1572,1594,1575,1597,1577,1599,3485,3564,3579,3482,3583],
    ['superior_vena_cava'])
  region('shoulder', 'Left shoulder muscles and bones',
    ['1467M','1468M','1513M','1500M','1506M',3279,3237,3262])
  region('iliac', 'Abdominal aorta and iliac vessels', [1932,3464,3565,3466,3567,3484,3568],
    ['left_common_iliac_vein','right_common_iliac_vein'])
  region('portal', 'Portal vein and selected liver branches', [3073,3074,3111,3112,3113,3126],
    ['hepatic_portal_vein','right_branch_of_portal_vein','left_branch_of_portal_vein'])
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
      assert.equal(concepts.filter(c => c.id.startsWith('Region:')).length, 4)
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
