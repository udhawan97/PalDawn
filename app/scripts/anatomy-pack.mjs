import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'

const sha = data => createHash('sha256').update(data).digest('hex')
const read = file => readFileSync('../output/anatomy/' + file)
export function packReady() {
  try {
    const { upstream, femaleUpstream, files } = JSON.parse(read('manifest.json')) ?? {}
    if (!files?.['context.json']) return false
    // Pin both revisions, attribution and every model hash. MedlinePlus context varies by retrieval date.
    const { 'context.json': context, ...models } = files
    const pin = sha(JSON.stringify([upstream, femaleUpstream, Object.entries(models).sort()]))
    return pin === '390cc96a06f4a7b825783ae152b2490263cd7928c08e6efc4108dc08162bd15c'
      && sha(read('context.json')) === context
      && Object.entries(models).every(([file, hash]) => sha(read(file)) === hash)
  } catch (error) {
    if (error.code === 'ENOENT' || error instanceof SyntaxError) return false
    throw error
  }
}
