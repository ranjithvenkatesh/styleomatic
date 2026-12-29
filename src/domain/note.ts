import { findItem } from './catalogue.ts'
import { colourOf, hiddenSlots } from './outfit.ts'
import { SEASONS, type Catalogue, type Family, type Name, type Outfit, type Season } from './types.ts'

/** What works in a look. It is about the clothes only: never the body, and never a score. */
export type StyleNote =
  | { kind: 'echo'; family: Family; items: Name[] }
  | { kind: 'accent'; family: Family; item: Name }
  | { kind: 'calm' }
  | { kind: 'layers'; items: [Name, Name] }
  | { kind: 'season'; season: Season }

const NEUTRAL: readonly Family[] = ['black', 'white', 'grey', 'beige', 'brown']

export function styleNote(catalogue: Catalogue, outfit: Outfit): StyleNote | undefined {
  const hidden = hiddenSlots(catalogue, outfit)
  const pieces = outfit.flatMap((w) => {
    const item = findItem(catalogue, w.item)
    // Hair is part of the person, not of the clothes.
    if (!item || item.slot === 'hair' || hidden.has(item.slot)) return []
    return [{ item, family: colourOf(item, w.colour).family }]
  })
  if (pieces.length < 2) return undefined

  const colourful = pieces.filter((p) => !NEUTRAL.includes(p.family))
  for (const { family } of colourful) {
    const same = colourful.filter((p) => p.family === family)
    if (same.length > 1) return { kind: 'echo', family, items: same.map((p) => p.item.name) }
  }
  if (colourful.length === 1 && pieces.length > 2)
    return { kind: 'accent', family: colourful[0]!.family, item: colourful[0]!.item.name }
  if (colourful.length === 0) return { kind: 'calm' }

  const base = pieces.find((p) => p.item.area === 'base')
  const outer = pieces.find((p) => p.item.area === 'outer')
  if (base && outer) return { kind: 'layers', items: [base.item.name, outer.item.name] }

  const shared = SEASONS.filter((s) => pieces.every((p) => p.item.seasons.includes(s)))
  if (shared.length > 0 && shared.length < SEASONS.length) return { kind: 'season', season: shared[0]! }
  return undefined
}
