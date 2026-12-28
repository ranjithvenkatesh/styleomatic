import { useEffect, useState } from 'react'
import { parseCatalogue } from './domain/catalogue.ts'
import { fitOwn } from './own/registry.ts'
import type { Bundle, Catalogue } from './domain/types.ts'

const url = (path: string) => `${import.meta.env.BASE_URL}catalogue/${path}`

export const backgroundUrl = (id: string) => url(`backgrounds/${id}.svg`)

async function getJson(path: string): Promise<unknown> {
  const response = await fetch(url(path))
  if (!response.ok) throw new Error(`${path}: ${response.status}`)
  return response.json()
}

export const loadCatalogue = async (): Promise<Catalogue> => parseCatalogue(await getJson('catalogue.json'))

const ready = new Map<string, Bundle>()
const loading = new Map<string, Promise<void>>()

/** Load one bundle, once. A failed load can be tried again. */
export function loadBundle(id: string): Promise<void> {
  if (ready.has(id)) return Promise.resolve()
  let promise = loading.get(id)
  if (!promise) {
    promise = (id.startsWith('own/') ? fitOwn(id) : getJson(id === 'avatar' || id === 'masks' ? `${id}.json` : `items/${id}.json`))
      .then((bundle) => void ready.set(id, bundle as Bundle))
      .finally(() => loading.delete(id))
    loading.set(id, promise)
  }
  return promise
}

/** Forget everything drawn for an own drawing that was deleted or replaced. */
export function dropOwn(id?: string) {
  for (const [key, bundle] of ready) {
    if (!key.startsWith(id ? `own/${id}/` : 'own/')) continue
    const url = /href="(blob:[^"]+)"/.exec(bundle.image ?? '')?.[1]
    if (url) URL.revokeObjectURL(url)
    ready.delete(key)
  }
}

export const drawing = (bundle: string, name: string): string | undefined => ready.get(bundle)?.[name]

/** True once every bundle is here, so an outfit never appears piece by piece. */
export function useBundles(ids: string[]): boolean {
  const key = [...new Set(ids)].sort().join()
  const done = key.split(',').every((id) => ready.has(id))
  const [, refresh] = useState(0)

  useEffect(() => {
    if (done) return
    let active = true
    let timer: ReturnType<typeof setTimeout> | undefined
    const load = () =>
      Promise.all(key.split(',').map(loadBundle)).then(
        () => active && refresh((n) => n + 1),
        () => {
          if (active) timer = setTimeout(load, 3000)
        },
      )
    void load()
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [key, done])

  return done
}
