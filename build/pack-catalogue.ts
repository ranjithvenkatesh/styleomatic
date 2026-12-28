import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Plugin } from 'vite'
import { parseCatalogue } from '../src/domain/catalogue.ts'
import { SHAPES, SLOTS, VIEWS, type Bundle, type Catalogue } from '../src/domain/types.ts'

const BODY_PARTS = ['body', 'base-bottom', 'base-top', 'head']

/**
 * Turn the drawings and the catalogue into the files the app loads: one file
 * per item with all its drawings, one for the avatar, and one for the masks.
 */
export function packCatalogue(root: string): Map<string, string> {
  const files = new Map<string, string>()
  const catalogue = parseCatalogue(JSON.parse(readFileSync(join(root, 'catalogue.json'), 'utf8')))
  const path = (name: string) => join(root, 'drawings', `${name}.svg`)
  const drawing = (name: string) => {
    if (!existsSync(path(name))) throw new Error(`Missing drawing: ${name}.svg`)
    return unwrap(readFileSync(path(name), 'utf8'), name)
  }

  for (const item of catalogue.items) {
    const bundle: Bundle = {}
    for (const shape of SHAPES) {
      for (const view of VIEWS) bundle[`${shape}-${view}`] = drawing(`${item.id}_${shape}_${view}`)
      const under = `${item.id}-under_${shape}_front`
      if (existsSync(path(under))) bundle[`under-${shape}-front`] = drawing(under)
    }
    files.set(`items/${item.id}.json`, JSON.stringify(bundle))
  }

  files.set('avatar.json', JSON.stringify(avatarBundle(catalogue, drawing)))

  const masks: Bundle = {}
  for (const slot of SLOTS) for (const view of VIEWS) masks[`${slot}-${view}`] = drawing(`mask-${slot}_${view}`)
  files.set('masks.json', JSON.stringify(masks))

  for (const { id } of catalogue.backgrounds) files.set(`backgrounds/${id}.svg`, readFileSync(path(id), 'utf8'))
  files.set('catalogue.json', JSON.stringify(catalogue))
  return files
}

function avatarBundle(catalogue: Catalogue, drawing: (name: string) => string): Bundle {
  const bundle: Bundle = {}
  for (const shape of SHAPES) {
    for (const view of VIEWS)
      for (const part of BODY_PARTS) bundle[`${part}-${shape}-${view}`] = drawing(`${part}_${shape}_${view}`)
    for (const face of catalogue.faces) bundle[`${face.id}-${shape}-front`] = drawing(`${face.id}_${shape}_front`)
  }
  return bundle
}

/** Keep what is inside the outer <svg>, and refuse anything that could run code. */
export function unwrap(svg: string, name: string): string {
  const inner = /^\s*<svg[^>]*>([\s\S]*)<\/svg>\s*$/.exec(svg)?.[1]
  if (inner === undefined) throw new Error(`${name}.svg is not a plain SVG file`)
  if (/<(script|foreignObject|style|image|use|a)\b|\son\w+\s*=|\sstyle\s*=|javascript:/i.test(inner))
    throw new Error(`${name}.svg contains something other than shapes`)
  return inner
}

export function cataloguePlugin(root: string): Plugin {
  return {
    name: 'styleomatic-catalogue',
    generateBundle() {
      for (const [name, source] of packCatalogue(root))
        this.emitFile({ type: 'asset', fileName: `catalogue/${name}`, source })
    },
    configureServer(server) {
      const prefix = `${server.config.base}catalogue/`
      let files: Map<string, string> | undefined
      server.watcher.add(root)
      server.watcher.on('change', (file) => {
        if (!file.startsWith(root)) return
        files = undefined
        server.ws.send({ type: 'full-reload' })
      })
      server.middlewares.use((req, res, next) => {
        const url = (req.url ?? '').split('?')[0]!
        if (!url.startsWith(prefix)) return next()
        const name = url.slice(prefix.length)
        files ??= packCatalogue(root)
        const body = files.get(name)
        if (body === undefined) {
          res.statusCode = 404
          return res.end()
        }
        res.setHeader('Content-Type', name.endsWith('.svg') ? 'image/svg+xml' : 'application/json')
        res.end(body)
      })
    },
  }
}
