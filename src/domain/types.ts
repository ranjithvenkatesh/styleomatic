export const SLOTS = ['hair', 'shawl', 'accessories', 'top', 'bottoms', 'socks', 'shoes'] as const
export const SHAPES = ['a', 'b', 'c', 'd', 'e', 'f'] as const
export const VIEWS = ['front', 'back'] as const
export const SEASONS = ['spring', 'summer', 'autumn', 'winter'] as const
export const OCCASIONS = ['school', 'party', 'family', 'leisure'] as const
export const FAMILIES = [
  'red', 'orange', 'yellow', 'green', 'blue', 'purple', 'pink', 'brown', 'beige', 'white', 'grey', 'black',
] as const

export type Slot = (typeof SLOTS)[number]
export type Shape = (typeof SHAPES)[number]
export type View = (typeof VIEWS)[number]
export type Season = (typeof SEASONS)[number]
export type Occasion = (typeof OCCASIONS)[number]
export type Family = (typeof FAMILIES)[number]

export interface Colour {
  id: string
  name: string
  family: Family
  /** CSS variables of the drawing, such as main, trim and sole. */
  roles: Record<string, string>
}

export interface Item {
  id: string
  slot: Slot
  name: string
  /** Position in the catalogue's stacking order. */
  layer: string
  /** Part of the body. Accessories: one item per area. Tops: "base" or "outer". */
  area?: string
  /** Slots that cannot be seen while this item is worn. */
  hides: Slot[]
  /** For hats: hair above this height (on body shape a) is tucked in. */
  hairBelow?: number
  seasons: Season[]
  occasions: Occasion[]
  /** Part of the canvas shown on the item's button: x, y, width, height. */
  thumb: [number, number, number, number]
  thumbView?: View
  /** Set for a teen's own drawing. */
  own?: { back: boolean }
  colours: Colour[]
}

export interface Worn {
  item: string
  colour: string
}

/** Everything the avatar wears. The rules in outfit.ts keep it valid. */
export type Outfit = readonly Worn[]

export interface ReadyLook {
  id: string
  name: string
  occasion: Occasion
  wear: Worn[]
}

export interface Catalogue {
  version: number
  canvas: [number, number]
  shapes: { id: Shape; name: string; headShift: number }[]
  skins: { id: string; name: string; value: string }[]
  faces: { id: string; name: string }[]
  backgrounds: { id: string; name: string }[]
  /** Stacking order, bottom to top. */
  order: string[]
  items: Item[]
  looks: ReadyLook[]
}

export interface AvatarChoice {
  shape: Shape
  skin: string
  face: string
}

export interface SavedLook {
  id: string
  name: string
  occasion: Occasion
  outfit: Worn[]
  createdAt: string
  updatedAt: string
}

/** A teen's own drawing, already cleaned: 800 x 1720 pixels, for body shape a, from the front. */
export interface Drawing {
  id: string
  slot: Slot
  name: string
  image: Blob
  /** The drawing's main colour, such as #1a2b3c. */
  colour: string
  /** False for things like glasses, which cannot be seen from behind. */
  back: boolean
  createdAt: string
}

/** SVG code by drawing name, for example "a-front". */
export type Bundle = Record<string, string>
