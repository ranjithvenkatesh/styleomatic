// @vitest-environment jsdom
import { render, waitFor } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { packCatalogue } from '../../build/pack-catalogue.ts'
import { Avatar } from '../../src/components/Avatar.tsx'
import { scopeIds } from '../../src/components/Layers.tsx'
import { parseCatalogue } from '../../src/domain/catalogue.ts'
import type { AvatarChoice, Outfit } from '../../src/domain/types.ts'

const root = join(process.cwd(), 'catalogue')
const catalogue = parseCatalogue(JSON.parse(readFileSync(join(root, 'catalogue.json'), 'utf8')))
const avatar: AvatarChoice = { shape: 'a', skin: 'skin-4', face: 'face-calm' }
const fetched: string[] = []

beforeAll(() => {
  const files = packCatalogue(root)
  vi.stubGlobal('fetch', async (url: string) => {
    fetched.push(url)
    return new Response(files.get(url.split('/catalogue/')[1]!))
  })
})

const layer = (el: HTMLElement, id: string) => el.querySelector<SVGGElement>(`[data-layer="${id}"][data-drawing="a-front"]`)!

describe('Avatar', () => {
  it('draws, recolours without loading, and refills hair when a hat goes on', async () => {
    const hair = { item: 'hair-fade', colour: 'black' }
    const show = (outfit: Outfit) => <Avatar catalogue={catalogue} outfit={outfit} avatar={avatar} />
    const { container, rerender } = render(show([hair, { item: 'top-polo', colour: 'mint' }]))
    await waitFor(() => expect(layer(container, 'top-polo')?.innerHTML).toContain('<path'))
    expect(layer(container, 'top-polo').style.getPropertyValue('--main')).toBe('#9fd3bd')

    const before = fetched.length
    rerender(show([hair, { item: 'top-polo', colour: 'navy' }]))
    expect(layer(container, 'top-polo').style.getPropertyValue('--main')).toBe('#34436b')
    expect(fetched).toHaveLength(before)

    rerender(show([hair, { item: 'acc-beanie', colour: 'teal' }]))
    await waitFor(() => expect(layer(container, 'acc-beanie')).toBeTruthy())
    expect(layer(container, 'hair-fade').innerHTML).toContain('<path')
    expect(layer(container, 'hair-fade').closest('[clip-path]')).toBeTruthy()
  })

  it('gives every drawing its own clip-path ids', () => {
    expect(scopeIds('<clipPath id="c0"/><g clip-path="url(#c0)"/>', 'x')).toBe('<clipPath id="xc0"/><g clip-path="url(#xc0)"/>')
  })
})
