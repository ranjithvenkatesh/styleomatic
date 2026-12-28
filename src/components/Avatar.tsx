import { useEffect, useRef } from 'react'
import { useBundles } from '../drawings.ts'
import { layersOf, type Layer } from '../domain/outfit.ts'
import type { AvatarChoice, Catalogue, Outfit, View } from '../domain/types.ts'
import { text } from '../text.ts'
import { LayerDrawing } from './Layers.tsx'

interface Props {
  catalogue: Catalogue
  outfit: Outfit
  avatar: AvatarChoice
  view?: View
  /** Replaces the usual label. Pass an empty string where a button already names the avatar. */
  label?: string
}

export function Avatar({ catalogue, outfit, avatar, view = 'front', label = text.avatar.label(view) }: Props) {
  const layers = layersOf(catalogue, outfit, avatar, view)
  const ready = useBundles(layers.map((l) => l.bundle))
  // Keep the last complete look on screen while a new item loads.
  const last = useRef<Layer[]>([])
  useEffect(() => {
    if (ready) last.current = layers
  })
  const shown = ready ? layers : last.current

  return (
    <svg
      className="avatar"
      viewBox={`0 0 ${catalogue.canvas.join(' ')}`}
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
      data-testid="avatar"
      data-ready={ready}
      data-shape={avatar.shape}
      data-view={view}
    >
      <ellipse cx="200" cy="824" rx="92" ry="10" className="avatar-shadow" />
      {shown.map((l) => (
        <LayerDrawing key={`${l.bundle}/${l.drawing}`} layer={l} />
      ))}
    </svg>
  )
}
