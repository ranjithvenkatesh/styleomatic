import { useBundles } from '../drawings.ts'
import { itemLayer } from '../domain/outfit.ts'
import type { Colour, Item } from '../domain/types.ts'
import { LayerDrawing } from './Layers.tsx'

export function ItemThumb({ item, colour }: { item: Item; colour: Colour }) {
  const layer = itemLayer(item, colour.roles, 'a', item.thumbView ?? 'front')
  useBundles([layer.bundle])
  return (
    <svg className="thumb" viewBox={item.thumb.join(' ')} aria-hidden="true">
      {item.slot === 'hair' && !item.own && <LayerDrawing layer={{ bundle: item.id, drawing: 'under-a-front', roles: colour.roles }} />}
      <LayerDrawing layer={layer} />
    </svg>
  )
}
