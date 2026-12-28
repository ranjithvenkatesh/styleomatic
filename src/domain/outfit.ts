import { findItem, itemsIn } from './catalogue.ts'
import type { AvatarChoice, Catalogue, Item, Outfit, Shape, Slot, View, Worn } from './types.ts'

export const MAX_ACCESSORIES = 4

/** Two items with the same place replace each other. */
export function placeOf(item: Item): string {
  return item.slot === 'accessories' || item.slot === 'top' ? `${item.slot}:${item.area}` : item.slot
}

export function wornIn(catalogue: Catalogue, outfit: Outfit, slot: Slot): Worn[] {
  return outfit.filter((w) => findItem(catalogue, w.item)?.slot === slot)
}

export function colourOf(item: Item, id: string | undefined) {
  return item.colours.find((c) => c.id === id) ?? item.colours[0]!
}

/** A bare avatar still has hair, because hair is the one slot that is never empty. */
export function blankOutfit(catalogue: Catalogue, hair?: Worn): Outfit {
  const item = itemsIn(catalogue, 'hair')[0]!
  return [hair ?? { item: item.id, colour: item.colours[0]!.id }]
}

/** Would this item be a fifth accessory? */
export function isFull(catalogue: Catalogue, outfit: Outfit, item: Item): boolean {
  if (item.slot !== 'accessories') return false
  const others = wornIn(catalogue, outfit, 'accessories').filter(
    (w) => placeOf(findItem(catalogue, w.item)!) !== placeOf(item),
  )
  return others.length >= MAX_ACCESSORIES
}

/** Put an item on, replacing whatever is in its place. A fifth accessory changes nothing. */
export function putOn(catalogue: Catalogue, outfit: Outfit, item: Item, colourId?: string): Outfit {
  if (isFull(catalogue, outfit, item)) return outfit
  const place = placeOf(item)
  const replaced = outfit.find((w) => placeOf(findItem(catalogue, w.item)!) === place)
  // Hair colour is chosen separately from the style, so a new style keeps it.
  const wanted = colourId ?? (item.slot === 'hair' ? replaced?.colour : undefined)
  const worn: Worn = { item: item.id, colour: colourOf(item, wanted).id }
  return [...outfit.filter((w) => w !== replaced), worn]
}

/** Take an item off. Hair stays on. */
export function takeOff(catalogue: Catalogue, outfit: Outfit, itemId: string): Outfit {
  if (findItem(catalogue, itemId)?.slot === 'hair') return outfit
  return outfit.filter((w) => w.item !== itemId)
}

export function emptySlot(catalogue: Catalogue, outfit: Outfit, slot: Slot): Outfit {
  if (slot === 'hair') return outfit
  return outfit.filter((w) => findItem(catalogue, w.item)?.slot !== slot)
}

export function recolour(outfit: Outfit, itemId: string, colour: string): Outfit {
  return outfit.map((w) => (w.item === itemId ? { ...w, colour } : w))
}

/** The next or previous item of a slot, in place of the one put on last. */
export function step(catalogue: Catalogue, outfit: Outfit, items: Item[], slot: Slot, by: 1 | -1): Outfit {
  if (items.length === 0) return outfit
  const current = wornIn(catalogue, outfit, slot).at(-1)
  const at = items.findIndex((i) => i.id === current?.item)
  const next = at === -1 ? (by === 1 ? 0 : items.length - 1) : (at + by + items.length) % items.length
  const item = items[next]!
  if (item.id === current?.item) return outfit
  const rest = current && slot !== 'hair' ? outfit.filter((w) => w !== current) : outfit
  return putOn(catalogue, rest, item)
}

export function hiddenSlots(catalogue: Catalogue, outfit: Outfit): Set<Slot> {
  return new Set(outfit.flatMap((w) => findItem(catalogue, w.item)?.hides ?? []))
}

/** Rebuild an outfit from stored data, so it follows today's catalogue and rules. */
export function restore(catalogue: Catalogue, stored: Outfit): Outfit {
  let outfit = blankOutfit(catalogue)
  for (const w of stored) {
    const item = findItem(catalogue, w.item)
    if (item) outfit = putOn(catalogue, outfit, item, w.colour)
  }
  return outfit
}

export function sameOutfit(a: Outfit, b: Outfit): boolean {
  const key = (o: Outfit) => o.map((w) => `${w.item}/${w.colour}`).sort().join()
  return key(a) === key(b)
}

export interface Layer {
  /** Bundle that holds the drawing: an item id, or "avatar". */
  bundle: string
  drawing: string
  /** CSS variables without the leading dashes. */
  roles: Record<string, string>
  /** Only the part below this height is shown. */
  below?: number
}

/** Built-in items share one bundle per item. Own drawings are fitted one view at a time. */
export function itemLayer(item: Item, roles: Record<string, string>, shape: Shape, view: View): Layer {
  if (item.own) return { bundle: `own/${item.id}/${shape}-${view}`, drawing: 'image', roles: {} }
  return { bundle: item.id, drawing: `${shape}-${view}`, roles }
}

/** The drawings that make up the avatar, bottom to top. */
export function layersOf(catalogue: Catalogue, outfit: Outfit, avatar: AvatarChoice, view: View): Layer[] {
  const { shape } = avatar
  const worn = outfit.flatMap((w) => {
    const item = findItem(catalogue, w.item)
    return item ? [{ item, roles: colourOf(item, w.colour).roles }] : []
  })
  const hidden = hiddenSlots(catalogue, outfit)
  const skin = catalogue.skins.find((s) => s.id === avatar.skin) ?? catalogue.skins[0]!
  const hair = worn.find((w) => w.item.slot === 'hair')
  const self = { skin: skin.value, ...(hair && { hair: hair.roles.main! }) }

  const shift = catalogue.shapes.find((s) => s.id === shape)?.headShift ?? 0
  const brims = worn.flatMap((w) => (w.item.hairBelow === undefined ? [] : [w.item.hairBelow + shift]))
  const below = brims.length > 0 ? Math.max(...brims) : undefined

  const own = (part: string): Layer => ({ bundle: 'avatar', drawing: `${part}-${shape}-${view}`, roles: self })
  const has = (test: (i: Item) => boolean) => worn.some((w) => test(w.item))

  const byLayer: Record<string, Layer[]> = {
    body: [own('body')],
    head: [own('head')],
    face: view === 'front' ? [own(avatar.face)] : [],
    'base-top': has((i) => i.slot === 'top' && i.area === 'base') ? [] : [own('base-top')],
    'base-bottom': has((i) => i.slot === 'bottoms') ? [] : [own('base-bottom')],
  }
  for (const { item, roles } of worn) {
    if (hidden.has(item.slot)) continue
    if (item.own && view === 'back' && !item.own.back) continue
    const tuck = item.slot === 'hair' && below !== undefined ? { below } : {}
    ;(byLayer[item.layer] ??= []).push({ ...itemLayer(item, roles, shape, view), ...tuck })
    if (item.slot === 'hair' && view === 'front' && !item.own)
      (byLayer['hair-under'] ??= []).push({ bundle: item.id, drawing: `under-${shape}-front`, roles, ...tuck })
  }
  return catalogue.order.flatMap((name) => byLayer[name] ?? [])
}
