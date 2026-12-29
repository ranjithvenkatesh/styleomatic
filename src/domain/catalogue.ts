import { FAMILIES, LANGUAGES, OCCASIONS, SEASONS, SHAPES, SLOTS, VIEWS, type Catalogue, type Item } from './types.ts'

const HEX = /^#[0-9a-f]{6}$/i
const ID = /^[a-z0-9-]+$/
/** Layers the app fills itself. Every other layer belongs to items. */
const OWN_LAYERS = ['hair-under', 'body', 'base-bottom', 'base-top', 'head', 'face']

class CatalogueError extends Error {}

function check(ok: unknown, where: string, what: string): asserts ok {
  if (!ok) throw new CatalogueError(`${where}: ${what}`)
}

const isText = (v: unknown): v is string => typeof v === 'string' && v.trim() !== ''
/** Written in every language, so no one sees a gap. */
const isName = (v: unknown) => LANGUAGES.every((l) => isText((v as Record<string, unknown> | undefined)?.[l]))
const isSubset = (v: unknown, allowed: readonly string[]) =>
  Array.isArray(v) && v.every((x) => allowed.includes(x)) && new Set(v).size === v.length

function checkItem(item: Item, order: string[]) {
  const at = `Item ${item?.id ?? '(no id)'}`
  check(isText(item.id) && ID.test(item.id), at, 'id is missing or not in lower case')
  check(SLOTS.includes(item.slot), at, 'slot is missing or unknown')
  check(isName(item.name), at, 'name is missing in one or more languages')
  check(order.includes(item.layer) && !OWN_LAYERS.includes(item.layer), at, 'layer is missing or not in "order"')
  if (item.slot === 'accessories' || item.slot === 'shawl') check(isText(item.area), at, 'area is missing')
  if (item.slot === 'top') check(item.area === 'base' || item.area === 'outer', at, 'area must be "base" or "outer"')
  check(isSubset(item.hides, SLOTS), at, 'hides is missing or names an unknown slot')
  check(item.hairBelow === undefined || Number.isFinite(item.hairBelow), at, 'hairBelow must be a number')
  check(isSubset(item.seasons, SEASONS) && item.seasons.length > 0, at, 'seasons is missing or unknown')
  check(isSubset(item.occasions, OCCASIONS) && item.occasions.length > 0, at, 'occasions is missing or unknown')
  check(Array.isArray(item.thumb) && item.thumb.length === 4 && item.thumb.every(Number.isFinite), at, 'thumb needs four numbers')
  check(item.thumbView === undefined || VIEWS.includes(item.thumbView), at, 'thumbView is unknown')
  check(Array.isArray(item.colours) && item.colours.length > 0, at, 'colours is missing')
  const roles = Object.keys(item.colours[0]?.roles ?? {}).sort().join()
  for (const colour of item.colours) {
    const here = `${at}, colour ${colour?.id ?? '(no id)'}`
    check(isText(colour.id) && isName(colour.name), here, 'id or name is missing')
    check(FAMILIES.includes(colour.family), here, 'family is missing or unknown')
    check(colour.roles && HEX.test(colour.roles.main ?? ''), here, 'the main colour is missing')
    check(Object.values(colour.roles).every((v) => HEX.test(v)), here, 'colours must look like #1a2b3c')
    check(Object.keys(colour.roles).sort().join() === roles, here, 'must set the same roles as the first colour')
  }
  check(new Set(item.colours.map((c) => c.id)).size === item.colours.length, at, 'two colours share an id')
}

/** Check a catalogue file and return it typed. Throws with the item and field at fault. */
export function parseCatalogue(data: unknown): Catalogue {
  const c = data as Catalogue
  check(c && typeof c === 'object' && c.version === 1, 'Catalogue', 'version must be 1')
  for (const key of ['shapes', 'skins', 'faces', 'backgrounds', 'order', 'items', 'looks'] as const)
    check(Array.isArray(c[key]) && c[key].length > 0, 'Catalogue', `${key} is missing`)
  check(c.shapes.map((s) => s.id).join() === SHAPES.join(), 'Catalogue', `shapes must be ${SHAPES.join(', ')}`)
  check(c.shapes.every((s) => isName(s.name)), 'Catalogue', 'a shape has no name')
  check(c.skins.every((s) => isName(s.name) && HEX.test(s.value)), 'Catalogue', 'a skin tone is incomplete')
  check([...c.faces, ...c.backgrounds].every((f) => isText(f.id) && isName(f.name)), 'Catalogue', 'a face or background is incomplete')
  check(OWN_LAYERS.every((l) => c.order.includes(l)), 'Catalogue', `order must include ${OWN_LAYERS.join(', ')}`)

  for (const item of c.items) checkItem(item, c.order)
  check(new Set(c.items.map((i) => i.id)).size === c.items.length, 'Catalogue', 'two items share an id')
  check(c.items.some((i) => i.slot === 'hair'), 'Catalogue', 'at least one hair item is needed')

  for (const look of c.looks) {
    const at = `Look ${look.id}`
    check(isName(look.name) && OCCASIONS.includes(look.occasion), at, 'name or occasion is missing')
    for (const w of look.wear)
      check(c.items.find((i) => i.id === w.item)?.colours.some((k) => k.id === w.colour), at, `unknown item or colour ${w.item}/${w.colour}`)
  }
  return c
}

const indexes = new WeakMap<Catalogue, Map<string, Item>>()

export function findItem(catalogue: Catalogue, id: string): Item | undefined {
  let index = indexes.get(catalogue)
  if (!index) indexes.set(catalogue, (index = new Map(catalogue.items.map((i) => [i.id, i]))))
  return index.get(id)
}

export function itemsIn(catalogue: Catalogue, slot: Item['slot']): Item[] {
  return catalogue.items.filter((i) => i.slot === slot)
}
