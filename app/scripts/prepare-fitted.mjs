// CC BY 4.0 geometry only. Keep Human Atlas organ memberships independent of fitted anatomy.
import { credits as femaleCredits, replaceSurfaces } from './female-surfaces.mjs'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { appendFileSync, cpSync, mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { gunzipSync } from 'node:zlib'

export const fittedPin = 'e7c3f24d31997425c3a59bfab6fd5ce43bd4ac51'
const base = 'https://raw.githubusercontent.com/ImliStack/Body-Atlas-3D/' + fittedPin + '/public/'
const read = file => execFileSync('curl', ['--fail', '--silent', '--show-error', '--location', '--retry', '2', '--max-time', '90', base + file], { maxBuffer: 8 * 1024 * 1024 })
const digest = data => createHash('sha256').update(data).digest('hex')

// IDs in this exact revision. Omit overlapping native cartilages/carotid, repeated
// surfaces, uncertain laterality or placement and pelvic floor approximations.
const excluded = new Set([
  '2440','2769','2775','2776','2792','2793','2808','3483',
  '3201','2013','2386','2394',
  '2041','2044','2190','1469','1469M','3493','3589','1735','2754',
  '1449M','1450','1450M','1453M','1457M','1458M','1465','1465M',
  '2542','2543','2544','2545','2546','2547','2548','2549','2550','2551','2552','2553',
].map(id => 'G_FJ' + id))

export function prepareFitted(pack, male, native) {
  const raw = read('models/atlas-female.json')
  assert.equal(digest(raw), '7b0deea250e85140beae455cd6ebf6f6a76a91e883729e5883634534c2a60c7b')
  const model = JSON.parse(raw)
  assert.deepEqual(model.parts.slice(0, native.parts.length), native.parts)
  assert.deepEqual(model.chunks.slice(0, native.chunks.length), native.chunks)
  assert.equal(model.parts.filter(p => excluded.has(p.id)).length, excluded.size)
  const additions = model.parts.filter(p => p.graft === 'bp3d-male' && !excluded.has(p.id))
  const groups = new Map()
  const source = new Map(male.parts.map(p => ['G_' + p.id, p]))
  for (const part of additions) {
    const original = source.get(part.id)
    assert.equal(original.conceptId, part.conceptId)
    assert.equal(original.system, part.system)
    assert.equal(original.name, part.name)
    // Direct study links always point at the geometry of the selected part.
    if (!groups.has(part.conceptId)) groups.set(part.conceptId, { id: part.conceptId, name: part.name, elements: [] })
    groups.get(part.conceptId).elements.push(part.id)
  }
  // Offer compound selections only when all original members survived the fit.
  // A subset of vessels must never stand in for a whole organ.
  const retained = new Set(additions.map(part => part.id))
  for (const { id, name, elements } of male.concepts) {
    if (groups.has(id)) continue
    const members = elements.map(part => 'G_' + part)
    if (members.every(part => retained.has(part))) groups.set(id, { id, name, elements: members })
  }
  model.parts = [...native.parts, ...additions]
  model.concepts = [...native.concepts, ...groups.values()]
  const buffers = model.chunks.slice(native.chunks.length).map(chunk => {
    const gzip = read(chunk.gzip.slice(1))
    assert.equal(gzip.length, chunk.gzipBytes)
    const bin = gunzipSync(gzip, { maxOutputLength: chunk.bytes })
    assert.equal(bin.length, chunk.bytes)
    return bin
  })
  // Offline converters need the unmodified placement landmarks, never the public output.
  if (process.argv.includes('--alignment')) {
    const scratch = join(pack, '../native')
    const sourceDir = join(scratch, 'before/models')
    mkdirSync(sourceDir, { recursive: true })
    for (const chunk of [...male.chunks, ...native.chunks]) {
      cpSync(join(pack, chunk.url), join(scratch, 'before', chunk.url))
    }
    writeFileSync(join(sourceDir, 'atlas.json'), JSON.stringify(male))
    writeFileSync(join(scratch, 'baseline.json'), JSON.stringify(model))
    buffers.forEach((bin, i) => writeFileSync(join(sourceDir, 'female-' + (native.chunks.length + i) + '.bin'), bin))
  }
  replaceSurfaces(pack, model, native, buffers)
  appendFileSync(join(pack, 'ATTRIBUTION.md'), '\n\n' + femaleCredits)
  const credits = read('ATTRIBUTION.md')
  assert.equal(digest(credits), '81ef69e51cc1f28a436bd3bcf0d8cc6dae40f25bf489f5075d06f70508de73b9')
  appendFileSync(join(pack, 'ATTRIBUTION.md'), '\n\n## Fitted layers by ImliStack / Body Atlas 3D (data only, CC BY 4.0)\n\nhttps://github.com/ImliStack/Body-Atlas-3D/tree/' + fittedPin + '/public/models\n\nPalDawn keeps HRA groupings, retains ' + additions.filter(p => p.graft === 'bp3d-male').length + ' fitted meshes and adds direct study links and fully represented source groups. Upstream credits and fitting details follow.\n\n' + credits)
  console.log('Fitted female reference:', model.parts.length, 'meshes,', model.concepts.length, 'concepts')
  return model
}
