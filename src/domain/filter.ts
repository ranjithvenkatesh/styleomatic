import type { Colour, Family, Item, Occasion, Season } from './types.ts'

export interface Filter {
  family?: Family
  season?: Season
  occasion?: Occasion
}

export const isActive = (f: Filter) => Boolean(f.family || f.season || f.occasion)

export function applyFilter(items: Item[], f: Filter): Item[] {
  return items.filter(
    (i) =>
      (!f.family || i.colours.some((c) => c.family === f.family)) &&
      (!f.season || i.seasons.includes(f.season)) &&
      (!f.occasion || i.occasions.includes(f.occasion)),
  )
}

/** The colour an item is shown in while a colour filter is on. */
export function filteredColour(item: Item, f: Filter): Colour | undefined {
  return f.family ? item.colours.find((c) => c.family === f.family) : undefined
}
