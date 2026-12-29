import 'fake-indexeddb/auto'
import { openDB } from 'idb'
import { afterEach, describe, expect, it } from 'vitest'
import { DB_NAME, deleteStorage, openStorage, UPGRADES } from '../../src/storage/db.ts'
import type { Drawing, SavedLook } from '../../src/domain/types.ts'
import { wear } from './helpers.ts'

const look = (id: string, updatedAt: string): SavedLook => ({
  id, name: `Look ${id}`, occasion: 'school', outfit: wear('hair-fade', 'top-polo'), createdAt: '2026-01-01', updatedAt,
})

afterEach(deleteStorage)

describe('storage on the device', () => {
  it('uses a name no other app on the domain has', () => expect(DB_NAME).toBe('styleomatic'))

  it('keeps settings and looks after closing', async () => {
    const first = await openStorage()
    await first.set('avatar', { shape: 'e', skin: 'skin-2', face: 'face-grin' })
    await first.putLook(look('1', '2026-01-01'))
    first.close()

    const second = await openStorage()
    expect(await second.get('avatar')).toEqual({ shape: 'e', skin: 'skin-2', face: 'face-grin' })
    expect(await second.looks()).toEqual([look('1', '2026-01-01')])
    expect(await second.get('styleNotes')).toBeUndefined()
    second.close()
  })

  it('lists the newest look first, updates by id and deletes', async () => {
    const s = await openStorage()
    await s.putLook(look('1', '2026-01-01'))
    await s.putLook(look('2', '2026-01-02'))
    expect((await s.looks()).map((l) => l.id)).toEqual(['2', '1'])
    await s.putLook({ ...look('1', '2026-01-03'), name: 'Neu' })
    expect((await s.looks()).map((l) => l.name)).toEqual(['Neu', 'Look 2'])
    await s.deleteLook('1')
    expect((await s.looks()).map((l) => l.id)).toEqual(['2'])
    s.close()
  })

  it('opens a database made by version 1 of the app', async () => {
    // Written out by hand on purpose: this is what phones already hold. Never edit it.
    const old = await openDB('styleomatic', 1, {
      upgrade(db) {
        db.createObjectStore('settings')
        db.createObjectStore('looks', { keyPath: 'id' })
        db.createObjectStore('drawings', { keyPath: 'id' })
      },
    })
    await old.put('settings', { shape: 'b', skin: 'skin-1', face: 'face-calm' }, 'avatar')
    await old.put('looks', look('old', '2026-01-01'))
    old.close()

    const s = await openStorage()
    expect((await s.get('avatar'))?.shape).toBe('b')
    expect((await s.looks()).map((l) => l.id)).toEqual(['old'])
    expect([...s.db.objectStoreNames]).toEqual(['changes', 'drawings', 'looks', 'settings'])
    s.close()
  })

  it('keeps data when a later version adds a store', async () => {
    const now = await openStorage()
    await now.putLook(look('1', '2026-01-01'))
    now.close()

    const later = await openStorage([...UPGRADES, (db) => void db.createObjectStore('later' as 'looks')])
    expect(later.db.version).toBe(UPGRADES.length + 1)
    expect(await later.looks()).toHaveLength(1)
    later.close()
  })

  const drawing: Drawing = {
    id: 'd', slot: 'top', name: 'Blitz', image: new Blob(['x']), colour: '#112233', back: true, createdAt: '2026-01-01T00:00:00.000Z',
  }

  it('keeps, changes and deletes own drawings', async () => {
    const s = await openStorage()
    await s.putDrawing(drawing)
    await s.putDrawing({ ...drawing, name: 'Donner' })
    const [kept] = await s.drawings()
    expect(kept).toMatchObject({ name: 'Donner', colour: '#112233' })
    expect(kept!.image.type).toBe('image/png')
    expect(await kept!.image.text()).toBe('x')
    // Plain bytes, not a blob: iPhones refuse blobs in private browsing.
    expect((await s.db.getAll('drawings'))[0]!.image).not.toBeInstanceOf(Blob)
    await s.deleteDrawing('d')
    expect(await s.drawings()).toEqual([])
    s.close()
  })

  it('replaces everything at once, or nothing if one part fails', async () => {
    const s = await openStorage()
    await s.set('avatar', { shape: 'a', skin: 'skin-1', face: 'face-calm' })
    await s.putLook(look('old', '2026-01-01'))

    // A look without an id cannot be stored. It comes after the old data was cleared.
    const broken = { ...look('x', '2026-01-02'), id: undefined } as unknown as SavedLook
    await expect(s.replaceAll({ settings: {}, looks: [look('new', '2026-01-02'), broken], drawings: [drawing] })).rejects.toThrow()
    expect((await s.looks()).map((l) => l.id)).toEqual(['old'])
    expect((await s.get('avatar'))?.shape).toBe('a')
    expect(await s.drawings()).toEqual([])

    await s.replaceAll({ settings: { styleNotes: false }, looks: [look('new', '2026-01-02')], drawings: [drawing] })
    expect((await s.looks()).map((l) => l.id)).toEqual(['new'])
    expect(await s.get('avatar')).toBeUndefined()
    expect(await s.get('styleNotes')).toBe(false)
    expect(await s.drawings()).toHaveLength(1)
    s.close()
  })
})
