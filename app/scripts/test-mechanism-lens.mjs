import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const ROOT = new URL('..', import.meta.url)
const read = (path) => readFileSync(new URL(path, ROOT), 'utf8')

const app = read('src/App.tsx')
const canvas = read('src/scene/SceneCanvas.tsx')
const figure = read('src/ui/AnatomyFigure.tsx')
const reference = read('src/anatomy/ReferenceViewer.tsx')
const explorer = read('src/ui/DiseaseExplorer.tsx')
const playwright = read('playwright.config.mjs')

assert.match(app, /lazy\(\(\) => sceneRecoveryRequested/)
assert.match(app, /import\('\.\/scene\/SceneCanvas\?scene-recovery'\)/)
assert.match(app, /import\('\.\/scene\/SceneCanvas'\)/)
assert.match(app, /Suspense fallback=/)
assert.match(canvas, /webglcontextlost/)
assert.doesNotMatch(read('src/scene/VoyageScene.tsx'), /HumanSystemsScene/)
assert.match(figure, /VITE_ANATOMY_PREVIEW/)
assert.match(figure, /<OrganPlate/)
assert.match(reference, /<AnatomyScene/)
assert.match(reference, /ORGAN_ANCHORS.filter/)
assert.match(explorer, /data-phase-detail=/)
assert.match(explorer, /data-focus-part=/)
assert.match(explorer, /conditionGuides\[disease.id\]/)
assert.match(explorer, /<AnatomyFigure/)
assert.doesNotMatch(explorer, /Conceptual 3D diagram/)
assert.match(playwright, /name: 'chromium'/)
assert.match(playwright, /name: 'webkit'/)

console.log('Organ study checks: drawings and reference views, separate First Light scene')
