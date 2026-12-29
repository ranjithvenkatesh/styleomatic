import { describe, expect, it } from 'vitest'
import { itemsIn } from '../../src/domain/catalogue.ts'
import { applyFilter, filteredColour, isActive } from '../../src/domain/filter.ts'
import { styleNote } from '../../src/domain/note.ts'
import { shuffle } from '../../src/domain/shuffle.ts'
import { SLOTS } from '../../src/domain/types.ts'
import { de } from '../../src/text/de.ts'
import { en } from '../../src/text/en.ts'
import { catalogue, item, seeded, wear } from './helpers.ts'

describe('filters', () => {
  it('work together in every slot', () => {
    for (const slot of SLOTS)
      for (const i of applyFilter(itemsIn(catalogue, slot), { family: 'blue', season: 'winter', occasion: 'school' })) {
        expect(i.colours.some((c) => c.family === 'blue')).toBe(true)
        expect(i.seasons).toContain('winter')
        expect(i.occasions).toContain('school')
      }
    const shoes = applyFilter(itemsIn(catalogue, 'shoes'), { season: 'summer', occasion: 'family' }).map((i) => i.id)
    expect(shoes).toEqual(['shoes-loafers', 'shoes-sandals'])
  })

  it('can leave nothing, and leave everything', () => {
    expect(applyFilter(itemsIn(catalogue, 'shoes'), { family: 'purple', season: 'winter', occasion: 'family' })).toEqual([])
    expect(applyFilter(catalogue.items, {})).toHaveLength(53)
    expect(isActive({})).toBe(false)
  })

  it('shows items in the colour that was asked for', () => {
    expect(filteredColour(item('top-polo'), { family: 'yellow' })?.id).toBe('yellow')
    expect(filteredColour(item('top-polo'), {})).toBeUndefined()
  })
})

describe('style note', () => {
  it('names a colour that comes back', () => {
    const o = [{ item: 'top-polo', colour: 'yellow' }, { item: 'shoes-rain-boots', colour: 'yellow' }]
    const note = styleNote(catalogue, o)!
    expect(de.note(note)).toBe('Gelb taucht mehrmals auf: Poloshirt und Gummistiefel. Das hält den Look zusammen.')
    expect(en.note(note)).toBe('Yellow appears more than once: Polo shirt and Wellies. That ties the look together.')
  })
  it('names a single accent', () => {
    const o = [{ item: 'top-turtleneck', colour: 'black' }, { item: 'bottom-cargo', colour: 'grey' }, { item: 'acc-beanie', colour: 'coral' }]
    expect(styleNote(catalogue, o)).toEqual({ kind: 'accent', family: 'red', item: { de: 'Beanie', en: 'Beanie' } })
  })
  it('says nothing about hair, and nothing when there is little to say', () => {
    expect(styleNote(catalogue, wear('hair-fade', 'top-polo'))).toBeUndefined()
    expect(styleNote(catalogue, wear('hair-fade'))).toBeUndefined()
  })
  it('never mentions the body or gives a score', () => {
    const random = seeded(5)
    const hair = itemsIn(catalogue, 'hair').flatMap((i) => [i.name.de, i.name.en])
    for (let n = 0; n < 500; n++) {
      const note = styleNote(catalogue, shuffle(catalogue, wear('hair-fade'), new Set(), random))
      if (!note) continue
      const said = `${de.note(note)} ${en.note(note)}`
      expect(said).not.toMatch(/figur|körper|schlank|dick\b|bauch|bein|haut|haar|gesicht|punkt|note|stern[^o]|\bbody|slim\b(?! jeans)|\bfat\b|belly|\blegs?\b|skin|\bhair|\bface|score|points?\b|%/i)
      for (const h of hair) expect(said).not.toContain(h)
    }
  })
})
