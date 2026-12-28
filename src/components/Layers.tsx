import { memo, useId, useLayoutEffect, useRef, type CSSProperties } from 'react'
import { drawing } from '../drawings.ts'
import type { Layer } from '../domain/outfit.ts'

/** Clip-path ids must be unique in the page, because many drawings are shown at once. */
export const scopeIds = (svg: string, prefix: string) =>
  svg.replaceAll('id="c', `id="${prefix}c`).replaceAll('url(#c', `url(#${prefix}c`)

/** One drawing. Its colours are CSS variables, so a new colour loads and redraws nothing. */
export const LayerDrawing = memo(function LayerDrawing({ layer }: { layer: Layer }) {
  const prefix = useId().replace(/[^\w-]/g, '')
  const group = useRef<SVGGElement>(null)
  const svg = drawing(layer.bundle, layer.drawing)
  const tucked = layer.below !== undefined

  useLayoutEffect(() => {
    if (group.current) group.current.innerHTML = svg ? scopeIds(svg, prefix) : ''
    // Putting on a hat wraps the hair in a clip, which makes a new, empty element.
  }, [svg, prefix, tucked])

  const style = Object.fromEntries(Object.entries(layer.roles).map(([k, v]) => [`--${k}`, v])) as CSSProperties
  const shape = <g ref={group} style={style} data-layer={layer.bundle} data-drawing={layer.drawing} />
  if (!tucked) return shape
  return (
    <>
      <clipPath id={`${prefix}tuck`}>
        <rect x="0" y={layer.below} width="400" height="860" />
      </clipPath>
      <g clipPath={`url(#${prefix}tuck)`}>{shape}</g>
    </>
  )
})
