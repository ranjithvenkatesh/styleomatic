import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'
import { afterAll, describe, expect, it } from 'vitest'
import { packCatalogue, unwrap } from '../../build/pack-catalogue.ts'
import { parseCatalogue } from '../../src/domain/catalogue.ts'
import { SHAPES, SLOTS, VIEWS } from '../../src/domain/types.ts'
import { catalogue, rawCatalogue, ROOT } from './helpers.ts'

const SOURCE = join(ROOT, 'catalogue')

describe('catalogue file', () => {
  it('has the 53 planned items, split across the slots', () => {
    const count = Object.fromEntries(SLOTS.map((s) => [s, catalogue.items.filter((i) => i.slot === s).length]))
    expect(count).toEqual({ hair: 8, shawl: 5, accessories: 11, top: 11, bottoms: 8, socks: 4, shoes: 6 })
  })

  it.each(['id', 'slot', 'name', 'layer', 'hides', 'seasons', 'occasions', 'thumb', 'colours'])(
    'rejects an item without %s',
    (field) => {
      const data = rawCatalogue()
      delete data.items[3][field]
      expect(() => parseCatalogue(data)).toThrow(field === 'id' ? /id is missing/ : new RegExp(field))
    },
  )

  it('rejects a name that is missing in one language', () => {
    const data = rawCatalogue()
    delete data.items[3].name.en
    expect(() => parseCatalogue(data)).toThrow(/name is missing/)
  })

  it.each(['accessories', 'shawl', 'top'])('rejects %s without a body area', (slot) => {
    const data = rawCatalogue()
    delete data.items.find((i: { slot: string }) => i.slot === slot).area
    expect(() => parseCatalogue(data)).toThrow(/area/)
  })

  it('rejects unknown values, repeated ids and colours with different roles', () => {
    const broken = (edit: (d: any) => void) => () => {
      const data = rawCatalogue()
      edit(data)
      parseCatalogue(data)
    }
    expect(broken((d) => (d.items[0].seasons = ['monsoon']))).toThrow(/seasons/)
    expect(broken((d) => (d.items[1].id = d.items[0].id))).toThrow(/share an id/)
    expect(broken((d) => (d.items[0].colours[1].roles.trim = '#ffffff'))).toThrow(/same roles/)
    expect(broken((d) => (d.items[0].colours[0].roles.main = 'red'))).toThrow(/main|look like/)
    expect(broken((d) => (d.looks[0].wear[0].item = 'top-toga'))).toThrow(/top-toga/)
  })
})

describe('packing', () => {
  const files = packCatalogue(SOURCE)

  it('makes one file per item, with every shape and view', () => {
    for (const { id } of catalogue.items) {
      const bundle = JSON.parse(files.get(`items/${id}.json`)!)
      for (const shape of SHAPES) for (const view of VIEWS) expect(bundle[`${shape}-${view}`], `${id} ${shape} ${view}`).toMatch(/^</)
    }
  })

  it('has a front and a back mask for all seven slots', () => {
    const masks = JSON.parse(files.get('masks.json')!)
    expect(Object.keys(masks)).toHaveLength(14)
    for (const slot of SLOTS) for (const view of VIEWS) expect(masks[`${slot}-${view}`]).toContain('<path')
  })

  it('stays under the 0.6 MB the spec allows', () => {
    const size = [...files.values()].reduce((sum, f) => sum + gzipSync(f).length, 0)
    expect(size).toBeLessThan(600_000)
  })

  it('uses exactly the colour roles that the catalogue offers', () => {
    for (const item of catalogue.items) {
      const used = new Set([...files.get(`items/${item.id}.json`)!.matchAll(/var\(--([a-z]+),/g)].map((m) => m[1]))
      expect([...used].sort(), item.id).toEqual(Object.keys(item.colours[0]!.roles).sort())
    }
  })

  const temp = mkdtempSync(join(tmpdir(), 'catalogue-'))
  afterAll(() => rmSync(temp, { recursive: true }))

  it('takes a new item from drawings and a catalogue entry alone', () => {
    cpSync(SOURCE, temp, { recursive: true })
    const data = rawCatalogue()
    data.items.push({ ...data.items.find((i: { id: string }) => i.id === 'top-polo'), id: 'top-new', name: { de: 'Neu', en: 'New' } })
    writeFileSync(join(temp, 'catalogue.json'), JSON.stringify(data))
    expect(() => packCatalogue(temp)).toThrow('Missing drawing: top-new_a_front.svg')

    const drawing = readFileSync(join(SOURCE, 'drawings/top-polo_a_front.svg'))
    for (const shape of SHAPES) for (const view of VIEWS) writeFileSync(join(temp, `drawings/top-new_${shape}_${view}.svg`), drawing)
    expect(packCatalogue(temp).has('items/top-new.json')).toBe(true)
  })

  it('refuses drawings that could run code or load something', () => {
    const svg = (inner: string) => `<svg xmlns="http://www.w3.org/2000/svg">${inner}</svg>`
    expect(unwrap(svg('<path d="M0 0"/>'), 'ok')).toBe('<path d="M0 0"/>')
    for (const bad of ['<script>1</script>', '<path onclick="x()"/>', '<image href="https://example.com/a.png"/>', '<g style="fill:red"/>'])
      expect(() => unwrap(svg(bad), 'bad')).toThrow(/other than shapes/)
  })
})
