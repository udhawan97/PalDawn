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
    return pin === '22f1aa3af15877512d64411fa76576083f64f86d41467c71c6124c4ab908cd7b'
      && sha(read('context.json')) === context
      && Object.entries(models).every(([file, hash]) => sha(read(file)) === hash)
  } catch (error) {
    if (error.code === 'ENOENT' || error instanceof SyntaxError) return false
    throw error
  }
}
