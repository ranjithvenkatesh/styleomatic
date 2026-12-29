import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { CSP } from '../../build/csp.ts'
import { parseRoute } from '../../src/route.ts'
import { ROOT } from './helpers.ts'

const read = (path: string) => readFileSync(ROOT + path, 'utf8')
const sources = readdirSync(`${ROOT}src`, { recursive: true, encoding: 'utf8' }).filter((f) => /\.tsx?$/.test(f))

describe('project rules', () => {
  it('nginx and the preview server send the same security policy', () => {
    expect(read('docker/nginx.conf')).toContain(`Content-Security-Policy "${CSP}"`)
  })

  it('keeps all interface text in src/text', () => {
    for (const file of sources.filter((f) => f.endsWith('.tsx'))) {
      const code = read(`src/${file}`)
      expect(code.match(/(?:aria-label|title|alt|placeholder)="[^"]+"/g), file).toBeNull()
      expect(code.match(/<\/?[A-Za-z][^<>{}=]*>\s*[A-Za-zÄÖÜäöüß„][^<>{}();=]*<\//g), file).toBeNull()
    }
  })

  it('sets the base path in one place', () => {
    for (const file of sources) expect(read(`src/${file}`), file).not.toContain('/styleomatic')
  })
})

describe('routes', () => {
  it.each([
    ['', { screen: 'start' }],
    ['#/edit', { screen: 'edit' }],
    ['#/compare/a/b', { screen: 'compare', ids: ['a', 'b'] }],
    ['#/compare/a', { screen: 'start' }],
    ['#/nonsense', { screen: 'start' }],
  ])('%s', (hash, route) => expect(parseRoute(hash)).toEqual(route))
})
