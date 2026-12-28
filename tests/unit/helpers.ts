import { readFileSync } from 'node:fs'
import { parseCatalogue } from '../../src/domain/catalogue.ts'
import type { Item, Worn } from '../../src/domain/types.ts'

export const ROOT = new URL('../../', import.meta.url).pathname
export const rawCatalogue = () => JSON.parse(readFileSync(`${ROOT}catalogue/catalogue.json`, 'utf8'))
export const catalogue = parseCatalogue(rawCatalogue())

export function item(id: string): Item {
  const found = catalogue.items.find((i) => i.id === id)
  if (!found) throw new Error(`No item ${id}`)
  return found
}

/** Wear items in their first colour. */
export const wear = (...ids: string[]): Worn[] => ids.map((id) => ({ item: id, colour: item(id).colours[0]!.id }))
export const ids = (outfit: readonly Worn[]) => outfit.map((w) => w.item)

/** Repeatable random numbers (mulberry32). */
export function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
