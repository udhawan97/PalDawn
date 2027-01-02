import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'

const sha = data => createHash('sha256').update(data).digest('hex')
const read = file => readFileSync('../output/anatomy/' + file)
export function packReady() {
  try {
    const { upstream, femaleUpstream, fittedUpstream, surfacePin, files } = JSON.parse(read('manifest.json')) ?? {}
    if (!files?.['context.json']) return false
    // Pin all input revisions, attribution and every model hash. MedlinePlus context varies by retrieval date.
    const { 'context.json': context, ...models } = files
    const pin = sha(JSON.stringify([upstream, femaleUpstream, fittedUpstream, surfacePin, Object.entries(models).sort()]))
    return pin === '0000f2a9d0fb0ea6fb81fd19ed9b5c890ae9b47e900b047d931dc630cb2f6229'
      && sha(read('context.json')) === context
      && Object.entries(models).every(([file, hash]) => sha(read(file)) === hash)
  } catch (error) {
    if (error.code === 'ENOENT' || error instanceof SyntaxError) return false
    throw error
  }
}
