import { describe, expect, it } from 'vitest'
import {
  blankOutfit, emptySlot, isFull, layersOf, putOn, recolour, restore, sameOutfit, step, takeOff, wornIn,
} from '../../src/domain/outfit.ts'
import { itemsIn } from '../../src/domain/catalogue.ts'
import { SHAPES, SLOTS, VIEWS, type AvatarChoice, type Outfit, type View } from '../../src/domain/types.ts'
import { catalogue, ids, item, wear } from './helpers.ts'

const avatar: AvatarChoice = { shape: 'a', skin: 'skin-4', face: 'face-calm' }
const put = (outfit: Outfit, ...names: string[]) => names.reduce((o, n) => putOn(catalogue, o, item(n)), outfit)
const drawn = (outfit: Outfit, view: View = 'front', who = avatar) =>
  layersOf(catalogue, outfit, who, view).map((l) => (l.bundle === 'avatar' ? l.drawing : l.bundle))

describe('putting items on and taking them off', () => {
  it('replaces an item in the same slot', () => {
    expect(ids(put(wear('hair-fade'), 'shoes-loafers', 'shoes-sandals'))).toEqual(['hair-fade', 'shoes-sandals'])
  })

  it('allows one base layer and one outer layer', () => {
    const o = put(wear('hair-fade'), 'top-polo', 'top-bomber', 'top-bolt-tee', 'top-cardigan')
    expect(ids(wornIn(catalogue, o, 'top'))).toEqual(['top-bolt-tee', 'top-cardigan'])
  })

  it('allows one accessory per body area and four in all', () => {
    let o = put(wear('hair-fade'), 'acc-hoops', 'acc-star-earrings')
    expect(ids(wornIn(catalogue, o, 'accessories'))).toEqual(['acc-star-earrings'])

    o = put(o, 'acc-belt', 'acc-watch', 'acc-cap')
    expect(isFull(catalogue, o, item('acc-pendant'))).toBe(true)
    expect(put(o, 'acc-pendant')).toBe(o)
    // Swapping within an area still works when four are worn.
    expect(ids(put(o, 'acc-beanie'))).toContain('acc-beanie')
    expect(wornIn(catalogue, put(o, 'acc-beanie'), 'accessories')).toHaveLength(4)
  })

  it('empties every slot except hair', () => {
    for (const slot of SLOTS) {
      const full = put(wear('hair-afro'), 'shawl-wrap', 'acc-belt', 'top-polo', 'bottom-cargo', 'socks-ankle', 'shoes-sneakers')
      expect(wornIn(catalogue, emptySlot(catalogue, full, slot), slot)).toHaveLength(slot === 'hair' ? 1 : 0)
    }
    expect(ids(takeOff(catalogue, wear('hair-afro', 'top-polo'), 'hair-afro'))).toContain('hair-afro')
    expect(ids(takeOff(catalogue, wear('hair-afro', 'top-polo'), 'top-polo'))).toEqual(['hair-afro'])
  })

  it('keeps the hair colour when the style changes', () => {
    const o = putOn(catalogue, [{ item: 'hair-fade', colour: 'pink' }], item('hair-afro'))
    expect(o).toEqual([{ item: 'hair-afro', colour: 'pink' }])
  })

  it('recolours one item only', () => {
    const o = recolour(wear('hair-fade', 'top-polo'), 'top-polo', 'navy')
    expect(o).toEqual([...wear('hair-fade'), { item: 'top-polo', colour: 'navy' }])
  })
})

describe('swiping', () => {
  const shoes = itemsIn(catalogue, 'shoes')
  it('goes through the items in both directions and wraps around', () => {
    let o: Outfit = wear('hair-fade')
    for (const s of [...shoes, shoes[0]!]) {
      o = step(catalogue, o, shoes, 'shoes', 1)
      expect(ids(o)).toEqual(['hair-fade', s.id])
    }
    expect(ids(step(catalogue, o, shoes, 'shoes', -1))).toEqual(['hair-fade', shoes.at(-1)!.id])
  })
  it('replaces the last accessory instead of piling them up', () => {
    const o = step(catalogue, wear('hair-fade', 'acc-belt', 'acc-round-glasses'), itemsIn(catalogue, 'accessories'), 'accessories', 1)
    expect(ids(o)).toEqual(['hair-fade', 'acc-belt', 'acc-sunglasses'])
  })
  it('does nothing when the filter leaves no items', () => {
    const o = wear('hair-fade')
    expect(step(catalogue, o, [], 'shoes', 1)).toBe(o)
  })
})

describe('stacking the avatar', () => {
  it('shows base-layer clothing only in empty slots', () => {
    expect(drawn(wear('hair-fade'))).toEqual(expect.arrayContaining(['base-top-a-front', 'base-bottom-a-front']))
    expect(drawn(wear('hair-fade', 'top-polo'))).not.toContain('base-top-a-front')
    expect(drawn(wear('hair-fade', 'bottom-shorts'))).not.toContain('base-bottom-a-front')
    // A jacket is open, so it needs something under it.
    expect(drawn(wear('hair-fade', 'top-bomber'))).toContain('base-top-a-front')
  })

  it('hides hair under a hijab, and brings it back afterwards', () => {
    const o = wear('hair-long-straight', 'shawl-hijab')
    expect(drawn(o)).not.toContain('hair-long-straight')
    expect(drawn(takeOff(catalogue, o, 'shawl-hijab'))).toContain('hair-long-straight')
  })

  it('tucks hair into a hat at the height of the head', () => {
    const below = (shape: AvatarChoice['shape']) =>
      layersOf(catalogue, wear('hair-afro', 'acc-beanie'), { ...avatar, shape }, 'front').find((l) => l.bundle === 'hair-afro')?.below
    expect(below('a')).toBe(88)
    expect(below('f')).toBeCloseTo(88 + 83.4)
  })

  it('follows the stacking order of the catalogue', () => {
    const o = wear('acc-round-glasses', 'top-bomber', 'top-polo', 'bottom-slim-jeans', 'socks-tights', 'hair-fade')
    const order = drawn(o)
    const at = (name: string) => order.indexOf(name)
    expect(at('body-a-front')).toBeLessThan(at('socks-tights'))
    expect(at('socks-tights')).toBeLessThan(at('bottom-slim-jeans'))
    expect(at('top-polo')).toBeLessThan(at('top-bomber'))
    expect(at('hair-fade')).toBeLessThan(at('acc-round-glasses'))
  })

  it('has a body, a head and, from the front, a face on every shape', () => {
    for (const shape of SHAPES)
      for (const view of VIEWS) {
        const names = drawn(wear('hair-fade'), view, { ...avatar, shape })
        expect(names).toEqual(expect.arrayContaining([`body-${shape}-${view}`, `head-${shape}-${view}`]))
        expect(names.includes(`face-calm-${shape}-front`)).toBe(view === 'front')
      }
  })

  it('passes skin and hair colour to the drawings', () => {
    const o: Outfit = [{ item: 'hair-fade', colour: 'copper' }]
    const face = layersOf(catalogue, o, { ...avatar, skin: 'skin-7' }, 'front').find((l) => l.drawing.startsWith('face'))
    expect(face?.roles).toEqual({ skin: '#7a4d35', hair: '#b5562f' })
  })
})

describe('stored outfits', () => {
  it('drops unknown items and colours, and always has hair', () => {
    const o = restore(catalogue, [{ item: 'top-toga', colour: 'red' }, { item: 'top-polo', colour: 'nope' }])
    expect(o).toEqual([...blankOutfit(catalogue), ...wear('top-polo')])
  })
  it('compares outfits without regard to order', () => {
    expect(sameOutfit(wear('hair-fade', 'top-polo'), wear('top-polo', 'hair-fade'))).toBe(true)
    expect(sameOutfit(wear('hair-fade'), wear('hair-afro'))).toBe(false)
  })
  it('accepts every ready-made look unchanged', () => {
    for (const look of catalogue.looks) expect(sameOutfit(restore(catalogue, look.wear), look.wear), look.name).toBe(true)
  })
})
