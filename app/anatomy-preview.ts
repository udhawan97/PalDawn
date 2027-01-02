import { createReadStream, existsSync } from 'node:fs'
import { resolve } from 'node:path'
import type { Plugin, Connect } from 'vite'

// Only the development server reads the preparation folder. Preview serves the built artifact.
export function anatomyPreview(enabled: boolean): Plugin {
  const pack = resolve(process.cwd(), '../output/anatomy')
  const middleware: Connect.NextHandleFunction = (req, res, next) => {
    const path = new URL(req.url ?? '/', 'http://localhost').pathname
    const match = path.match(/\/anatomy\/(models\/(atlas(?:-female(?:-fitted|-only)?)?\.json|(?:body|female)-\d+\.bin(?:\.gz)?)|context\.json|ATTRIBUTION\.md)$/)
    if (!enabled || !match) return next()
    const file = resolve(pack, match[1])
    if (!existsSync(file)) { res.statusCode = 404; res.end('Local anatomy pack unavailable'); return }
    res.setHeader('Content-Type', file.endsWith('.json') ? 'application/json' : file.endsWith('.md') ? 'text/plain; charset=utf-8' : 'application/octet-stream')
    res.setHeader('Cache-Control', 'no-store')
    createReadStream(file).pipe(res)
  }
  return {
    name: 'paldawn-anatomy-preview',
    transformIndexHtml(html) {
      if (!enabled) return html
      return html.replace(/<title>.*?<\/title>/, '<title>PalDawn — Anatomy Lab</title>').replace(/(<meta (?:property|name)="(?:og|twitter):title" content=")[^"]*/g, '$1PalDawn — Anatomy Lab').replace(/(<meta (?:name|property)="(?:(?:og|twitter):)?description" content=")[^"]*/g, '$1Explore reference anatomy, organ research and source-linked condition pathways. Educational preview with qualified review pending.')
    },
    configureServer(server) { server.middlewares.use(middleware) },
  }
}
