import assert from 'node:assert/strict'
import { copyFileSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { packReady } from './anatomy-pack.mjs'
import { validateRecord } from '../../pipeline/provenance/validate.mjs'

const source = '../output/anatomy'
const target = 'dist-anatomy/anatomy'
const text = file => readFileSync(file, 'utf8')
assert.ok(packReady(), 'Reference revisions, attribution or file hashes differ from the pinned inventory')
const manifest = JSON.parse(text(source + '/manifest.json'))
const notices = []
for (const [id, pin, file] of [
  ['human-atlas--reference--1c38bf35', manifest.upstream, 'models/atlas.json'],
  ['paldawn--female-surfaces--v1', manifest.surfacePin, 'models/atlas-female-only.json'],
  ['body-atlas--fitted-layers--e7c3f24', manifest.fittedUpstream, 'models/atlas-female-fitted.json'],
  ['human-atlas--female-reference--d72b4f6', manifest.femaleUpstream, 'models/atlas-female.json'],
]) {
  const record = JSON.parse(text('../pipeline/provenance/records/' + id + '.json'))
  assert.deepEqual(validateRecord(record), [])
  assert.equal(record.usage_status, 'educational_preview')
  assert.equal(record.upstream.version_or_commit, pin)
  assert.equal(record.output_digest, 'sha256:' + manifest.files[file])
  notices.push(record.attribution.required_text, record.attribution.source_pack_url)
}
const assets = readdirSync('dist-anatomy/assets').filter(name => name.endsWith('.js'))
assert.ok(assets.some(name => name.startsWith('AnatomyStudy-')))
assert.ok(assets.some(name => name.startsWith('ReferenceViewer-')))
for (const name of assets) {
  assert.doesNotMatch(text('dist-anatomy/assets/' + name), /npm run lab|127\.0\.0\.1:4318|local study candidate/i)
}
// Copy only the integrity-checked inventory, never the rest of the local preparation folder.
mkdirSync(target + '/models', { recursive: true })
for (const name of ['manifest.json', ...Object.keys(manifest.files)]) {
  copyFileSync(source + '/' + name, target + '/' + name)
}
notices.push('PalDawn', text('../LICENSE'), 'Human Atlas by ashemag', text('src/anatomy/LICENSE'), text('THIRD_PARTY_LICENSES.md'))
writeFileSync(target + '/NOTICES.txt', notices.join('\n\n'))
console.log('Packaged both pinned educational references, attribution and software licenses.')
