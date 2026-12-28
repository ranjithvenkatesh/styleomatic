import { describe, expect, it } from 'vitest'
import { placeOf, restore, sameOutfit, wornIn } from '../../src/domain/outfit.ts'
import { shuffle } from '../../src/domain/shuffle.ts'
import { SEASONS, SLOTS, type Slot } from '../../src/domain/types.ts'
import { catalogue, item, seeded, wear } from './helpers.ts'

const start = wear('hair-afro', 'shawl-hijab', 'acc-belt', 'acc-watch', 'top-kurta', 'top-cardigan', 'bottom-slim-jeans', 'shoes-loafers')

describe('shuffle', () => {
  it('follows the slot rules in 500 looks', () => {
    const random = seeded(1)
    for (let n = 0; n < 500; n++) {
      const o = shuffle(catalogue, start, new Set(), random)
      const places = o.map((w) => placeOf(item(w.item)))
      expect(new Set(places).size).toBe(places.length)
      expect(wornIn(catalogue, o, 'hair')).toHaveLength(1)
      expect(wornIn(catalogue, o, 'accessories').length).toBeLessThanOrEqual(4)
      for (const slot of ['bottoms', 'shoes'] as const) expect(wornIn(catalogue, o, slot)).toHaveLength(1)
      expect(wornIn(catalogue, o, 'top').some((w) => item(w.item).area === 'base')).toBe(true)
      expect(sameOutfit(restore(catalogue, o), o)).toBe(true)
      expect(SEASONS.some((s) => o.every((w) => item(w.item).seasons.includes(s)))).toBe(true)
    }
  })

  it.each(SLOTS)('never changes %s when it is locked', (slot: Slot) => {
    const random = seeded(2)
    for (let n = 0; n < 50; n++)
      expect(wornIn(catalogue, shuffle(catalogue, start, new Set([slot]), random), slot)).toEqual(wornIn(catalogue, start, slot))
  })

  it('keeps a locked slot empty and a fully locked look as it is', () => {
    const random = seeded(3)
    for (let n = 0; n < 50; n++) expect(wornIn(catalogue, shuffle(catalogue, start, new Set(['socks']), random), 'socks')).toEqual([])
    expect(sameOutfit(shuffle(catalogue, start, new Set(SLOTS), random), start)).toBe(true)
  })

  it('reaches every item', () => {
    const random = seeded(4)
    const seen = new Set<string>()
    for (let n = 0; n < 2000; n++) for (const w of shuffle(catalogue, start, new Set(), random)) seen.add(w.item)
    expect(seen.size).toBe(catalogue.items.length)
  })
})
