import { itemsIn } from './catalogue.ts'
import { blankOutfit, putOn, wornIn } from './outfit.ts'
import { SEASONS, SLOTS, type Catalogue, type Item, type Outfit, type Slot } from './types.ts'

type Random = () => number

const pick = <T>(list: readonly T[], random: Random): T => list[Math.floor(random() * list.length)]!

/** Shuffle every slot that is not locked. One season is drawn first, so the pieces go together. */
export function shuffle(
  catalogue: Catalogue,
  outfit: Outfit,
  locked: ReadonlySet<Slot>,
  random: Random = Math.random,
): Outfit {
  const season = pick(SEASONS, random)
  let next = blankOutfit(catalogue)

  const add = (candidates: Item[]) => {
    const fitting = candidates.filter((i) => i.seasons.includes(season))
    if (fitting.length === 0) return
    const item = pick(fitting, random)
    next = putOn(catalogue, next, item, pick(item.colours, random).id)
  }
  const maybe = (chance: number, candidates: Item[]) => {
    if (random() < chance) add(candidates)
  }

  for (const slot of SLOTS) {
    if (locked.has(slot)) {
      for (const w of wornIn(catalogue, outfit, slot))
        next = putOn(catalogue, next, catalogue.items.find((i) => i.id === w.item)!, w.colour)
      continue
    }
    const items = itemsIn(catalogue, slot)
    if (slot === 'shawl') maybe(0.35, items)
    else if (slot === 'socks') maybe(0.8, items)
    else if (slot === 'accessories') for (let n = Math.floor(random() * 4); n > 0; n--) add(items)
    else if (slot === 'top') {
      add(items.filter((i) => i.area === 'base'))
      maybe(0.35, items.filter((i) => i.area === 'outer'))
    } else add(items)
  }
  return next
}
