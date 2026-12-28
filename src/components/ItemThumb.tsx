import { useBundles } from '../drawings.ts'
import type { Colour, Item } from '../domain/types.ts'
import { LayerDrawing } from './Layers.tsx'

export function ItemThumb({ item, colour }: { item: Item; colour: Colour }) {
  useBundles([item.id])
  const view = item.thumbView ?? 'front'
  return (
    <svg className="thumb" viewBox={item.thumb.join(' ')} aria-hidden="true">
      {item.slot === 'hair' && <LayerDrawing layer={{ bundle: item.id, drawing: 'under-a-front', roles: colour.roles }} />}
      <LayerDrawing layer={{ bundle: item.id, drawing: `a-${view}`, roles: colour.roles }} />
    </svg>
  )
}
