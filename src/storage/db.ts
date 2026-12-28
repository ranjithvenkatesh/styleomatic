import { deleteDB, openDB, type DBSchema, type IDBPDatabase, type IDBPTransaction } from 'idb'
import type { AvatarChoice, SavedLook, Slot, Worn } from '../domain/types.ts'

/** Other apps can share this browser storage, so the name must stay unique. */
export const DB_NAME = 'styleomatic'

export interface Settings {
  avatar: AvatarChoice
  styleNotes: boolean
  /** The look being edited, so closing the app does not lose it. */
  draft: { outfit: Worn[]; lookId?: string }
  lastBackup: string
}

export interface Drawing {
  id: string
  slot: Slot
  name: string
  image: Blob
  colour: string
  createdAt: string
}

interface Schema extends DBSchema {
  settings: { key: keyof Settings; value: Settings[keyof Settings] }
  looks: { key: string; value: SavedLook }
  drawings: { key: string; value: Drawing }
}

type Upgrade = (db: IDBPDatabase<Schema>, tx: IDBPTransaction<Schema, any, 'versionchange'>) => void

/**
 * One step per database version. Never change or remove a step that has been
 * released, and only ever add stores or fields: an older app cannot open a
 * newer database.
 */
export const UPGRADES: readonly Upgrade[] = [
  (db) => {
    db.createObjectStore('settings')
    db.createObjectStore('looks', { keyPath: 'id' })
    db.createObjectStore('drawings', { keyPath: 'id' })
  },
]

export type Storage = Awaited<ReturnType<typeof openStorage>>

export async function openStorage(upgrades: readonly Upgrade[] = UPGRADES) {
  const db: IDBPDatabase<Schema> = await openDB<Schema>(DB_NAME, upgrades.length, {
    upgrade(database, from, _to, tx) {
      for (const upgrade of upgrades.slice(from)) upgrade(database, tx)
    },
    // Another tab has a newer version: let it upgrade.
    blocking: () => db.close(),
  })

  return {
    db,
    close: () => db.close(),
    async get<K extends keyof Settings>(key: K): Promise<Settings[K] | undefined> {
      return (await db.get('settings', key)) as Settings[K] | undefined
    },
    async set<K extends keyof Settings>(key: K, value: Settings[K]): Promise<void> {
      await db.put('settings', value, key)
    },
    /** Newest first. */
    async looks(): Promise<SavedLook[]> {
      return (await db.getAll('looks')).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    },
    async putLook(look: SavedLook): Promise<void> {
      await db.put('looks', look)
    },
    async deleteLook(id: string): Promise<void> {
      await db.delete('looks', id)
    },
  }
}

export const deleteStorage = () => deleteDB(DB_NAME)
