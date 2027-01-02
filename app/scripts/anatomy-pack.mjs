import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'

const sha = data => createHash('sha256').update(data).digest('hex')
const read = file => readFileSync('../output/anatomy/' + file)
export function packReady() {
  try {
    const { upstream, femaleUpstream, fittedUpstream, files } = JSON.parse(read('manifest.json')) ?? {}
    if (!files?.['context.json']) return false
    // Pin all three revisions, attribution and every model hash. MedlinePlus context varies by retrieval date.
    const { 'context.json': context, ...models } = files
    const pin = sha(JSON.stringify([upstream, femaleUpstream, fittedUpstream, Object.entries(models).sort()]))
    return pin === 'ce8f49d825397ee1af0cce060ecc894c4357f7650fb24aa53c818e83e092e748'
      && sha(read('context.json')) === context
      && Object.entries(models).every(([file, hash]) => sha(read(file)) === hash)
  } catch (error) {
    if (error.code === 'ENOENT' || error instanceof SyntaxError) return false
    throw error
  }
}
