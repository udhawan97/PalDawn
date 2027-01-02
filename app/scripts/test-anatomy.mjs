import assert from 'node:assert/strict'
import { readFileSync, existsSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { gzipSync } from 'node:zlib'
import { createExplosionLayout } from '../src/anatomy/explosion-layout.ts'
import { FramePacing } from '../src/anatomy/frame-pacing.ts'
import { PointerTap } from '../src/anatomy/pointer-tap.ts'
import { atlasTools } from '../src/anatomy/agent-tools.ts'
import { decodeModelResponse } from '../src/anatomy/model-download.ts'
import { applyAtlasLabels, SYSTEMS } from '../src/anatomy/anatomy.ts'
// Node's TS loader requires explicit import extensions; bundle pure study logic with installed Vite.
import { build } from 'vite'
const bundled = await build({ configFile: false, logLevel: 'silent', build: { write: false, minify: false, lib: { entry: resolve('src/anatomy/studyLinks.ts'), formats: ['es'], fileName: 'study' } } })
const code = (Array.isArray(bundled) ? bundled[0] : bundled).output.find(o => o.type === 'chunk').code
const { relatedLessons, studyId, searchStructures, ORGAN_ANCHORS, SYSTEM_READING } = await import('data:text/javascript;base64,' + Buffer.from(code).toString('base64'))
const base = resolve('../output/anatomy/models')
for (const [file, meshCount, conceptCount] of [['atlas.json', 2234, 3432], ['atlas-female.json', 888, 1073], ['atlas-female-only.json', 1133, 1501], ['atlas-female-fitted.json', 2493, 3496]]) {
const atlas = JSON.parse(readFileSync(resolve(base, file)))
assert.equal(atlas.parts.length, meshCount); assert.equal(atlas.concepts.length, conceptCount)
const ids = new Set(atlas.parts.map(p => p.id)), parts = new Map(atlas.parts.map(p => [p.id, p]))
assert.equal(ids.size, meshCount)
const concepts = new Map(atlas.concepts.map(c => [c.id, c]))
assert.equal(concepts.size, conceptCount)
if (file !== 'atlas.json') {
  const display = applyAtlasLabels(structuredClone(atlas))
  for (const key of ['superior_rectal', 'inferior_mesenteric']) {
    for (const vessel of ['artery', 'vein']) {
      const id = 'VH_F_' + key + '_' + vessel
      const name = key.replace('_', ' ') + ' ' + vessel
      assert.equal(display.parts.find(p => p.id === id).name.toLowerCase(), name)
      assert.equal(display.concepts.find(c => c.id === 'HRA:' + id).name.toLowerCase(), name)
    }
  }
}
for (const part of atlas.parts) assert.ok(concepts.get(studyId(part))?.elements.includes(part.id), 'Unreachable study card ' + part.id)
if (file !== 'atlas-female.json') {
  const display = applyAtlasLabels(structuredClone(atlas))
  if (file !== 'atlas-female-only.json') {
    for (const id of ['FMA14764','FMA18805']) {
      const vessels = display.concepts.find(c => c.id === id).elements
      assert.equal(vessels.length, 2)
      assert.ok(vessels.every(key => parts.get(key).name.includes('iliac artery')))
    }
  }
  for (const [id, finger] of [['FMA60328', 'left little finger'], ['FMA60330', 'left ring finger']]) {
    const bones = display.concepts.find(c => c.id === id).elements
    assert.equal(bones.length, 3)
    assert.ok(bones.every(key => parts.get(key).name.endsWith('of ' + finger)))
  }
}
if (file === 'atlas-female-only.json') {
  const full = JSON.parse(readFileSync(resolve(base, 'atlas-female-fitted.json')))
  assert.deepEqual(atlas.parts, full.parts.filter(p => p.graft !== 'bp3d-male'))
  assert.deepEqual(atlas.concepts, full.concepts.filter(c => c.elements.every(id => ids.has(id))))
  assert.deepEqual(atlas.chunks, full.chunks.slice(0, 14))
  assert.ok(full.parts.every(p => (p.graft === 'bp3d-male') === (p.chunk >= atlas.chunks.length)))
  assert.ok(!concepts.has('FMA7480'), 'Do not offer an incomplete rib cage')
  for (const [source, count] of Object.entries({ denver: 74, bonehub: 107, utah: 2, vienna: 18, ct: 16, hvm: 6, 'ct-neck': 13, 'hra-1.10': 9 })) {
    const pieces = atlas.parts.filter(p => p.graft === source)
    assert.equal(pieces.length, count)
    assert.ok(pieces.every(p => p.sourcePart))
  }
  for (const [id, count] of [['neck',18], ['shoulder',8], ['portal',9], ['iliac',9]]) {
    const elements = concepts.get('Region:' + id).elements
    assert.equal(new Set(elements).size, count)
    assert.ok(elements.every(key => ids.has(key) && parts.get(key).graft !== 'bp3d-male'))
  }
  const newMuscles = atlas.parts.filter(p => p.sourcePart?.startsWith('MuscleMap') || p.graft === 'ct-neck' && p.system === 'muscular')
  assert.equal(newMuscles.length, 26)
  assert.ok(newMuscles.every(p => p.system === 'muscular'))
  assert.equal(newMuscles.filter(p => p.sourcePart.includes('estimated')).length, 6)
  const newVessels = atlas.parts.filter(p => ['ct','ct-neck','hvm'].includes(p.graft) && ['arterial','venous'].includes(p.system))
  assert.equal(newVessels.length, 19)
  assert.ok(newVessels.every(p => p.indexCount > 1500))
  assert.ok(!concepts.has('FMA18886'))
  assert.deepEqual(concepts.get('PalDawn:iliac-vein-left').elements, ['G_FJ3484'])
  const fingers = atlas.parts.filter(p => p.sourcePart?.startsWith('PHALANGE_HAND_'))
  assert.equal(new Set(fingers.map(p => p.sourcePart)).size, 28)
  for (const piece of fingers) {
    const side = piece.name.includes('left') ? 'LEFT' : 'RIGHT'
    assert.equal(piece.graft, 'bonehub')
    assert.ok(piece.sourcePart.endsWith(side + '.stl · ' + piece.name.split(' ')[0].toLowerCase()))
    assert.equal(piece.bounds[0][0] > 0, side === 'LEFT')
    assert.ok(piece.indexCount >= 3 * 440)
  }
  for (const [code, source] of [['FMA22552', 'denver'], ['FMA7987', 'bonehub'], ['FMA7148', 'ct'], ['FMA7486', 'hra-1.10']]) {
    assert.equal(parts.get(concepts.get(code).elements[0]).graft, source)
  }
}
if (file === 'atlas-female-fitted.json') {
  const native = JSON.parse(readFileSync(resolve(base, 'atlas-female.json')))
  assert.deepEqual(atlas.parts.slice(0, native.parts.length), native.parts)
  assert.deepEqual(atlas.concepts.slice(0, native.concepts.length), native.concepts)
  assert.deepEqual(atlas.chunks.slice(0, native.chunks.length), native.chunks)
  const added = atlas.parts.slice(native.parts.length)
  assert.equal(added.length, 1605)
  assert.equal(added.filter(p => p.graft === 'bp3d-male').length, 1360)
  assert.ok(added.every(p => p.graft && !['pregnancy','reproductive','urinary'].includes(p.system)))
  assert.equal(atlas.parts.filter(p => p.system === 'muscular').length, 397)
  assert.equal(atlas.parts.filter(p => p.system === 'skeletal').length, 328)
  assert.equal(atlas.parts.filter(p => p.system === 'pregnancy').length, 8)
  assert.ok(!ids.has('G_FJ2041') && !ids.has('G_FJ2044'))
  assert.equal(relatedLessons(atlas, concepts.get('FMA34682')).length, 0)
  const direct = new Set(added.map(p => p.conceptId))
  const maleGroups = JSON.parse(readFileSync(resolve(base, 'atlas.json'))).concepts
  const compound = maleGroups.filter(c => !direct.has(c.id) && c.elements.every(id => ids.has('G_' + id)))
  assert.equal(compound.length, 1126)
  for (const c of compound) assert.deepEqual(concepts.get(c.id).elements, c.elements.map(id => 'G_' + id))
  assert.equal(atlas.concepts.find(c => c.name === 'rib cage').elements.length, 41)
  assert.ok(!concepts.has('FMA7309') && !concepts.has('FMA7310'), 'Do not substitute fitted vessels for HRA lungs')
}
const files = atlas.chunks.map(c => { const b = readFileSync(resolve(base, c.url.split('/').pop())); assert.equal(b.length, c.bytes); return b })
let triangles = 0
for (const p of atlas.parts) {
  assert.ok(SYSTEMS.some(s => s.id === p.system)); assert.ok(p.name.trim())
  const b = files[p.chunk]; assert.ok(p.indices + p.indexCount * 4 <= b.length)
  const positions = new Float32Array(b.buffer, b.byteOffset + p.positions, p.vertexCount * 3)
  const indices = new Uint32Array(b.buffer, b.byteOffset + p.indices, p.indexCount)
  for (const value of positions) assert.ok(Number.isFinite(value))
  for (const index of indices) assert.ok(index < p.vertexCount)
  if (p.sourcePart) {
    const normals = new Int16Array(b.buffer, b.byteOffset + p.normals, p.vertexCount * 3)
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]
    for (let i = 0; i < positions.length; ++i) {
      lo[i%3] = Math.min(lo[i%3], positions[i])
      hi[i%3] = Math.max(hi[i%3], positions[i])
    }
    assert.deepEqual([lo, hi], p.bounds)
    assert.ok(normals.some(n => n !== 0))
    if (p.id === 'G_FJ3482') {
      // The left brachiocephalic vein crosses to the right to join the superior vena cava.
      assert.equal(p.sourcePart, 'brachiocephalic_vein_left')
      const xAt = level => positions.filter((_, i) => i % 3 === 0 && Math.abs(positions[i+1] - level) < .003)
      assert.ok(Math.max(...xAt(lo[1])) < 0 && Math.min(...xAt(hi[1])) > 0)
    } else if (p.graft !== 'bp3d-male' && /^(Left|Right) /i.test(p.name)) {
      assert.equal(lo[0]+hi[0] > 0, /^Left /i.test(p.name), p.name)
    }
  }
  triangles += p.indexCount / 3
}
assert.equal(triangles, atlas.triangles)
for (const c of atlas.concepts) { assert.ok(c.elements.length); for (const id of c.elements) assert.ok(ids.has(id)) }
for (const anchor of ORGAN_ANCHORS.filter(a => a.id.startsWith('HRA:') === (atlas.sex === 'female'))) assert.ok(atlas.concepts.some(c => c.id === anchor.id), anchor.id)
for (const sys of SYSTEMS) {
  assert.ok(SYSTEM_READING[sys.id])
  const results = searchStructures(atlas, '', sys.id, parts)
  for (const p of atlas.parts.filter(p => p.system === sys.id)) assert.ok(results.some(c => c.elements.includes(p.id)), `${p.id} missing from browse`)
}
assert.ok(searchStructures(atlas, 'heart', 'all', parts).some(c => c.name.toLowerCase() === 'heart'))
assert.ok(searchStructures(atlas, atlas.parts[0].id, 'all', parts).some(c => c.elements.includes(atlas.parts[0].id)))
assert.equal(searchStructures(atlas, 'nonexistent-word-xyz', 'all', parts).length, 0)
const heart = atlas.concepts.find(c => c.id === (atlas.sex === 'female' ? 'HRA:VH_F_heart' : 'FMA7088'))
assert.ok(relatedLessons(atlas, heart).some(x => x.disease.id === 'diabetes'))
if (atlas.sex === 'female') for (const id of ['HRA:VH_F_lungs', 'HRA:VH_F_eyes', 'HRA:Allen_brain']) assert.ok(relatedLessons(atlas, atlas.concepts.find(c => c.id === id)).length > 0, id)
if (atlas.sex !== 'female') assert.ok(relatedLessons(atlas, atlas.concepts.find(c => c.id === 'FMA7309')).length > 0)
const femur = searchStructures(atlas, 'femur', 'skeletal', parts)[0]
if (femur) assert.equal(relatedLessons(atlas, femur).length, 0, 'No invented disease mapping for unmapped bone')
for (const concept of atlas.concepts) for (const lesson of relatedLessons(atlas, concept)) {
  assert.ok(lesson.sources.length); assert.ok(lesson.disease.steps[lesson.stepIndex].bodyParts.includes(lesson.bodyPart))
}
for (const group of [atlas.parts, ...SYSTEMS.map(s => atlas.parts.filter(p => p.system === s.id))]) for (const aspect of [.46, 1, 1.7]) {
  const layout = createExplosionLayout(group, aspect), cells = [...layout.cells.values()]
  assert.equal(cells.length, group.length)
  for (let i = 0; i < cells.length; i++) {
    const a = cells[i]; assert.ok(Math.abs(a.x) + a.width / 2 <= layout.width / 2 + 1e-8)
    for (let j = i + 1; j < cells.length; j++) { const b = cells[j]; assert.ok(Math.abs(a.x-b.x) >= (a.width+b.width)/2-1e-8 || Math.abs(a.y-b.y) >= (a.height+b.height)/2-1e-8) }
  }
}
// A busy GPU does not queue another frame or block control input.
let busy = true, deleted = 0
const pacing = new FramePacing({
  TIMEOUT_EXPIRED: 1, fenceSync: () => ({}), deleteSync: () => deleted++,
  clientWaitSync: (_, flags, timeout) => { assert.equal(flags + timeout, 0); return busy ? 1 : 2 },
})
assert.ok(pacing.ready(0))
pacing.submitted(0)
assert.ok(!pacing.ready(16))
busy = false
assert.ok(pacing.ready(32))
pacing.submitted(32)
assert.ok(!pacing.ready(1032))
assert.ok(!pacing.ready(1048))
assert.ok(pacing.ready(1532))
pacing.submitted(1532)
pacing.dispose()
assert.equal(deleted, 3)

const tap = new PointerTap()
tap.down(1, 10, 10, 5); assert.equal(tap.up(1, 12, 11), true)
tap.down(1, 10, 10, 5); tap.move(1, 40, 10); assert.equal(tap.up(1, 10, 10), false)
tap.down(1, 10, 10, 12); tap.down(2, 20, 20, 12); assert.equal(tap.up(2, 20, 20), false); assert.equal(tap.up(1, 10, 10), false)
let selected
const [find, inspect] = atlasTools(atlas, c => selected = c)
assert.ok(find.execute({ query: 'heart' }).length); inspect.execute({ id: heart.id }); assert.equal(selected, heart)
assert.throws(() => inspect.execute({ id: 'missing' })); assert.throws(() => find.execute({ query: '' }))
console.log(`${file}: ${meshCount} meshes, ${conceptCount} concepts and all available-system mappings validated.`)
}
const context = JSON.parse(readFileSync(resolve('../output/anatomy/context.json')))
assert.ok(context.femaleReading.reproductive.source.includes('femalereproductivesystem'))
assert.ok(context.femaleStructures.uterus)
for (const reading of [...Object.values(context.reading), ...Object.values(context.femaleReading)]) { assert.ok(reading.topics.length >= 5); for (const topic of reading.topics) { assert.ok(topic.title.trim()); assert.ok(!['Site Map', 'Accessibility', 'Viewers & Players', 'Health Topics', 'Medical Encyclopedia', 'Drugs & Supplements'].includes(topic.title), 'Exclude site navigation from reading topics'); assert.ok(topic.url.startsWith('https://medlineplus.gov/')) } }
const original = Buffer.from('model bytes'), compressed = gzipSync(original)
for (const [payload, gzip] of [[original, false], [original, true], [compressed, true]]) assert.deepEqual(Buffer.from(await decodeModelResponse(new Response(payload), original.length, gzip)), original)
await assert.rejects(decodeModelResponse(new Response('bad'), 999, false))
await assert.rejects(decodeModelResponse(new Response('', { status: 404 }), 0, false))
assert.ok(!existsSync(resolve('dist/anatomy')), 'Normal build must exclude pending anatomy pack')
assert.ok(!readdirSync('dist/assets').some(f => f.startsWith('AnatomyStudy') || f.startsWith('AnatomyLanding') || f.startsWith('studyStorage')), 'Normal build must exclude candidate study chunks')
console.log('Anatomy checks passed: all meshes/buffers/concepts, all available-system browse coverage, explicit lesson mappings and source resolution, packing, picking, WebMCP, gzip handling, normal-build exclusion.')

// Research navigation uses source membership, preserves unknowns and exports only selected reading.
const researchBuild = await build({ configFile: false, logLevel: 'silent', build: { write: false, minify: false, lib: { entry: resolve('src/anatomy/research.ts'), formats: ['es'], fileName: 'research' } } })
const researchCode = (Array.isArray(researchBuild) ? researchBuild[0] : researchBuild).output.find(o => o.type === 'chunk').code
const { RESEARCH_TRACKS, ALL_CONDITIONS, ALL_RESEARCH_TOPICS, trackConcepts, suggestedTracks, researchContext, searchReading, exportReadingPlan } = await import('data:text/javascript;base64,' + Buffer.from(researchCode).toString('base64'))
const male = JSON.parse(readFileSync(resolve(base, 'atlas.json'))), female = JSON.parse(readFileSync(resolve(base, 'atlas-female.json')))
const allConceptIds = new Set([...male.concepts, ...female.concepts].map(c => c.id))
for (const track of RESEARCH_TRACKS) {
  assert.ok(track.conditions.length >= 5)
  assert.ok(track.anchors.length, `No locator for ${track.id}`)
  assert.equal(new URL(track.function.url).protocol, 'https:')
  for (const condition of track.conditions) {
    assert.ok(condition.summary.trim())
    assert.equal(new URL(condition.url).origin, 'https://medlineplus.gov')
    assert.deepEqual(condition, ALL_CONDITIONS.find(topic => topic.id === condition.id), 'Shared readings must have one consistent source and explanation')
  }
  for (const id of track.anchors) assert.ok(allConceptIds.has(id), `Missing source anchor ${id}`)
  for (const system of track.systems) assert.ok(SYSTEMS.some(s => s.id === system))
  assert.equal(new Set(track.conditions.map(t => t.id)).size, track.conditions.length)
}
assert.equal(new Set(RESEARCH_TRACKS.map(t => t.id)).size, RESEARCH_TRACKS.length)
assert.equal(new Set(RESEARCH_TRACKS.flatMap(t => t.conditions.map(c => c.id))).size, ALL_CONDITIONS.length)
assert.ok(searchReading(ALL_CONDITIONS, 'alveoli').some(t => t.id === 'pneumonia'))
assert.match(exportReadingPlan(['pneumonia']), /alveoli[\s\S]*https:\/\/medlineplus\.gov\/pneumonia\.html/)
assert.equal(new Set(ALL_RESEARCH_TOPICS.map(t => t.id)).size, ALL_RESEARCH_TOPICS.length)
for (const atlas of [male, female]) {
  for (const id of ['valves', 'airways', 'biliary', 'colon', 'retina', 'spine', 'lymphatic', 'memory']) {
    const [organ] = trackConcepts(atlas, RESEARCH_TRACKS.find(t => t.id === id))
    assert.ok(organ, id)
    assert.equal(suggestedTracks(atlas, organ).tracks[0].id, id, organ.id)
  }
  const heartTrack = RESEARCH_TRACKS.find(t => t.id === 'heart')
  const heart = trackConcepts(atlas, heartTrack)[0]
  assert.deepEqual(suggestedTracks(atlas, heart).tracks.map(t => t.id), ['heart'])
  const piece = { id: 'selected-piece', name: 'Unknown label', elements: [heart.elements[0]] }
  assert.ok(suggestedTracks(atlas, piece).tracks.some(t => t.id === 'heart'), 'Child meshes retain organ reading context')
  const unknown = { id: 'missing', name: 'heart', elements: ['unknown-piece'] }
  assert.equal(suggestedTracks(atlas, unknown).tracks.length, 0, 'A similar label must not invent a connection')
}
assert.equal(trackConcepts(male, RESEARCH_TRACKS.find(t => t.id === 'pelvis')).length, 0)
assert.equal(trackConcepts(female, RESEARCH_TRACKS.find(t => t.id === 'pelvis')).length, 2)
assert.equal(trackConcepts(female, RESEARCH_TRACKS.find(t => t.id === 'male-pelvis')).length, 0)
assert.equal(searchReading(ALL_RESEARCH_TOPICS, '  kidney   chronic ')[0].title, 'Chronic Kidney Disease')
const plan = exportReadingPlan(['function:kidneys', 'endometriosis', 'missing'])
assert.ok(plan.includes('filtration and reabsorption'))
assert.ok(plan.includes('https://medlineplus.gov/endometriosis.html'))
assert.ok(!plan.includes('Cardiomyopathy'))
assert.ok(!plan.includes('missing'))
console.log(`Research checks passed: ${RESEARCH_TRACKS.length} study tracks, ${ALL_CONDITIONS.length} condition topics, exact source anchors, child membership, unmapped references, search and bounded export.`)

const noConnection = researchContext(suggestedTracks(male, { id: 'unmapped', name: 'heart', elements: ['unknown-piece'] }), '')
assert.equal(noConnection.scope, 'Browse independently · no study connection mapped')
assert.equal(researchContext(null, 'kidneys').scope, 'Your chosen reading area')
const ligament = male.parts.find(p => p.id === 'FJ1284')
assert.ok(ligament)
const ligamentContext = researchContext(suggestedTracks(male, { id: ligament.conceptId, name: ligament.name, elements: [ligament.id] }), '')
assert.equal(ligamentContext.track.id, 'bones')
assert.equal(ligamentContext.scope, 'Broader system reading · no exact organ mapping')
console.log('Unmapped research context and actual connective-tissue fallback checks passed.')

// Preview-only study persistence keeps ordered reading state and per-reference IDs bounded and portable.
const storageBuild = await build({ configFile: false, logLevel: 'silent', build: { write: false, minify: false, lib: { entry: resolve('src/anatomy/studyStorage.ts'), formats: ['es'], fileName: 'study-storage' } } })
const storageCode = (Array.isArray(storageBuild) ? storageBuild[0] : storageBuild).output.find(o => o.type === 'chunk').code
const { MAX_ANATOMY_READING_ITEMS, MAX_ANATOMY_SAVED_STRUCTURES, exportAnatomyStudy, normalizeAnatomyStudy, parseAnatomyStudyImport } = await import('data:text/javascript;base64,' + Buffer.from(storageCode).toString('base64'))
const storedStudy = normalizeAnatomyStudy({
  queue: [{ id: 'function:heart', read: true }, { id: 'retired-topic', read: false }, { id: 'function:heart', read: false }, { id: '', read: true }, { id: 'unsafe topic', read: true }],
  saved: { male: ['FMA7088', 'retired-concept', 'FMA7088'], female: ['HRA:VH_F_heart'] },
  lastSelection: { male: 'FMA7088', female: 'unsafe selection' },
})
assert.deepEqual(storedStudy.queue, [{ id: 'function:heart', read: true }, { id: 'retired-topic', read: false }])
assert.deepEqual(storedStudy.saved.male, ['FMA7088', 'retired-concept'])
assert.deepEqual(storedStudy.saved.female, ['HRA:VH_F_heart'])
assert.deepEqual(storedStudy.lastSelection, { male: 'FMA7088', female: null })
const restoredStudy = parseAnatomyStudyImport(exportAnatomyStudy(storedStudy))
assert.equal(restoredStudy.ok, true)
assert.deepEqual(restoredStudy.data, storedStudy)
assert.equal(parseAnatomyStudyImport('{}').ok, false)
assert.equal(normalizeAnatomyStudy({ queue: Array.from({ length: MAX_ANATOMY_READING_ITEMS + 10 }, (_, i) => ({ id: `topic-${i}` })) }).queue.length, MAX_ANATOMY_READING_ITEMS)
assert.equal(normalizeAnatomyStudy({ saved: { male: Array.from({ length: MAX_ANATOMY_SAVED_STRUCTURES + 10 }, (_, i) => `concept-${i}`) } }).saved.male.length, MAX_ANATOMY_SAVED_STRUCTURES)
assert.equal(JSON.parse(exportAnatomyStudy(storedStudy)).schema_version, 2)
assert.equal(parseAnatomyStudyImport(JSON.stringify({ schema_version: 1, local_only: true, anatomy_preview: true, study: { queue: [], saved: {} } })).ok, true)
console.log('Anatomy study persistence checks passed: ordered read state, reference-scoped IDs, validated resume, unknown preservation, bounds and backup migration.')
