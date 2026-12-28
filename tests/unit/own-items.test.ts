import { describe, expect, it } from 'vitest'
import { applyFilter } from '../../src/domain/filter.ts'
import { mapHistory, startHistory, change, undo } from '../../src/domain/history.ts'
import { findItem } from '../../src/domain/catalogue.ts'
import { isFull, layersOf, putOn, restore, takeOff } from '../../src/domain/outfit.ts'
import type { AvatarChoice, Drawing, Slot } from '../../src/domain/types.ts'
import { itemIdOf, withDrawings } from '../../src/own/registry.ts'
import { catalogue, ids, wear } from './helpers.ts'

const make = (id: string, slot: Slot, back = true): Drawing => ({
  id, slot, name: id, image: new Blob(['x']), colour: '#2f5fa8', back, createdAt: '2026-01-01T00:00:00.000Z',
})
const avatar: AvatarChoice = { shape: 'e', skin: 'skin-1', face: 'face-calm' }

describe('own drawings as items', () => {
  const all = withDrawings(catalogue, [make('shirt', 'top'), make('glasses', 'accessories', false), make('pin', 'accessories'), make('mane', 'hair')])
  const own = (id: string) => findItem(all, `own-${id}`)!

  it('leaves the built-in catalogue alone', () => {
    expect(catalogue.items).toHaveLength(53)
    expect(all.items).toHaveLength(57)
    expect(itemIdOf({ id: 'x' })).toBe('own-x')
  })

  it('replaces the item in its slot, and accessories add up to four', () => {
    let outfit = putOn(all, wear('hair-fade', 'top-polo'), own('shirt'))
    expect(ids(outfit)).toEqual(['hair-fade', 'own-shirt'])
    outfit = putOn(all, putOn(all, outfit, own('glasses')), own('pin'))
    expect(ids(outfit)).toContain('own-glasses')
    expect(ids(outfit)).toContain('own-pin')
    outfit = putOn(all, putOn(all, outfit, findItem(all, 'acc-beanie')!), all.items.find((i) => i.slot === 'accessories' && !i.own && i.area !== findItem(all, 'acc-beanie')!.area)!)
    expect(isFull(all, outfit, { ...own('pin'), id: 'own-5', area: 'own-5' })).toBe(true)
    expect(ids(takeOff(all, outfit, 'own-shirt'))).not.toContain('own-shirt')
  })

  it('draws the view that is needed, and leaves out what cannot be seen from behind', () => {
    const outfit = putOn(all, putOn(all, putOn(all, wear('hair-fade'), own('shirt')), own('glasses')), own('mane'))
    const bundles = (view: 'front' | 'back') => layersOf(all, outfit, avatar, view).map((l) => l.bundle).filter((b) => b !== 'avatar')
    expect(bundles('front')).toEqual(['own/own-shirt/e-front', 'own/own-mane/e-front', 'own/own-glasses/e-front'])
    expect(bundles('back')).toEqual(['own/own-shirt/e-back', 'own/own-mane/e-back'])
  })

  it('is found by its colour', () => {
    expect(applyFilter([own('shirt')], { family: 'blue' })).toHaveLength(1)
    expect(applyFilter([own('shirt')], { family: 'red' })).toHaveLength(0)
  })

  it('leaves the slot empty after the drawing was deleted, also after undo', () => {
    const stored = [...wear('hair-fade', 'bottom-shorts'), { item: 'own-shirt', colour: 'own' }]
    expect(ids(restore(catalogue, stored))).toEqual(['hair-fade', 'bottom-shorts'])
    const history = change(startHistory(restore(all, stored)), restore(all, wear('hair-fade')))
    const cleaned = mapHistory(history, (o) => restore(catalogue, o))
    expect(ids(undo(cleaned).present)).toEqual(['hair-fade', 'bottom-shorts'])
  })
})
