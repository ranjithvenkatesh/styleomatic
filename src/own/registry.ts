import type { Bundle, Catalogue, Drawing, Item, Name, Shape, Slot, View } from '../domain/types.ts'
import { OCCASIONS, SEASONS } from '../domain/types.ts'
import { backOf, familyOf, fitPixels } from './pixels.ts'

/** The own drawings the app knows about right now, by item id. */
const known = new Map<string, Drawing>()

export const itemIdOf = (drawing: Pick<Drawing, 'id'>) => `own-${drawing.id}`

const LAYERS: Record<Slot, string> = {
  hair: 'hair', shawl: 'headscarf', accessories: 'glasses', top: 'top', bottoms: 'bottoms', socks: 'socks', shoes: 'shoes',
}
export const THUMBS: Record<Slot, Item['thumb']> = {
  hair: [100, 10, 200, 330], shawl: [96, 26, 208, 490], accessories: [80, 10, 240, 822], top: [84, 172, 232, 412],
  bottoms: [100, 362, 200, 414], socks: [140, 384, 120, 438], shoes: [128, 628, 144, 204],
}

/** Add own drawings to the catalogue, so every rule treats them like any other item. */
export function withDrawings(catalogue: Catalogue, drawings: Drawing[]): Catalogue {
  known.clear()
  for (const d of drawings) known.set(itemIdOf(d), d)
  // Teens name their drawings themselves, so the name is the same in every language.
  const nameOf = (d: Drawing): Name => ({ de: d.name, en: d.name })
  const items = drawings.map((d): Item => ({
    id: itemIdOf(d),
    slot: d.slot,
    name: nameOf(d),
    layer: LAYERS[d.slot],
    // Each own accessory has an area of its own: the app cannot tell where it is worn.
    area: d.slot === 'top' ? 'base' : itemIdOf(d),
    hides: [],
    seasons: [...SEASONS],
    occasions: [...OCCASIONS],
    thumb: THUMBS[d.slot],
    own: { back: d.back },
    colours: [{ id: 'own', name: nameOf(d), family: familyOf(d.colour), roles: { main: d.colour } }],
  }))
  return { ...catalogue, items: [...catalogue.items, ...items] }
}

/** Fit one view of a drawing. `key` looks like own/<item id>/<shape>-<view>. */
export async function fitOwn(key: string): Promise<Bundle> {
  const [, id, name] = key.split('/')
  const drawing = known.get(id!)
  if (!drawing) return {}
  const [shape, view] = name!.split('-') as [Shape, View]
  let image = drawing.image
  if (shape !== 'a' || view === 'back') {
    const { pixelsToPng, readPng } = await import('./canvas.ts')
    let pixels = await readPng(drawing.image)
    if (view === 'back') pixels = backOf(pixels, drawing.colour, drawing.slot === 'hair' || drawing.slot === 'shawl')
    if (shape !== 'a') pixels = fitPixels(pixels, shape)
    image = await pixelsToPng(pixels)
  }
  return { image: `<image href="${URL.createObjectURL(image)}" width="400" height="860"/>` }
}
