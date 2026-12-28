import { deleteDB, openDB, type DBSchema, type IDBPDatabase, type IDBPTransaction } from 'idb'
import type { AvatarChoice, Drawing, SavedLook, Worn } from '../domain/types.ts'

/** Other apps can share this browser storage, so the name must stay unique. */
export const DB_NAME = 'styleomatic'

export interface Settings {
  avatar: AvatarChoice
  styleNotes: boolean
  /** The look being edited, so closing the app does not lose it. */
  draft: { outfit: Worn[]; lookId?: string }
  lastBackup: string
  installHintSeen: boolean
  /** No backup reminder before this date. */
  backupHintAfter: string
}

interface Schema extends DBSchema {
  settings: { key: keyof Settings; value: Settings[keyof Settings] }
  looks: { key: string; value: SavedLook }
  drawings: { key: string; value: StoredDrawing }
}

/** The picture is kept as plain bytes, because iPhones refuse blobs in private browsing. */
type StoredDrawing = Omit<Drawing, 'image'> & { image: ArrayBuffer }

const pack = async (d: Drawing): Promise<StoredDrawing> => ({ ...d, image: await d.image.arrayBuffer() })
const unpack = (d: StoredDrawing): Drawing => ({ ...d, image: new Blob([d.image], { type: 'image/png' }) })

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
    async drawings(): Promise<Drawing[]> {
      return (await db.getAll('drawings')).map(unpack).sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    },
    async putDrawing(drawing: Drawing): Promise<void> {
      await db.put('drawings', await pack(drawing))
    },
    async deleteDrawing(id: string): Promise<void> {
      await db.delete('drawings', id)
    },
    /** Replace all data in one step: either everything is written or nothing. */
    async replaceAll(data: { settings: Partial<Settings>; looks: SavedLook[]; drawings: Drawing[] }): Promise<void> {
      // Done first: a transaction ends as soon as it has to wait for something else.
      const packed = await Promise.all(data.drawings.map(pack))
      const tx = db.transaction(['settings', 'looks', 'drawings'], 'readwrite')
      const writes: Promise<unknown>[] = []
      try {
        const [settings, looks, drawings] = [tx.objectStore('settings'), tx.objectStore('looks'), tx.objectStore('drawings')]
        writes.push(settings.clear(), looks.clear(), drawings.clear())
        for (const [key, value] of Object.entries(data.settings)) if (value !== undefined) writes.push(settings.put(value, key as keyof Settings))
        for (const look of data.looks) writes.push(looks.put(look))
        for (const drawing of packed) writes.push(drawings.put(drawing))
        await Promise.all([...writes, tx.done])
      } catch (error) {
        // Each write reports the cancelled step too. The first error says it all.
        for (const write of [...writes, tx.done]) write.catch(() => {})
        try {
          tx.abort()
        } catch {
          // The browser has already cancelled the whole step.
        }
        throw error
      }
    },
    async deleteLook(id: string): Promise<void> {
      await db.delete('looks', id)
    },
  }
}

export const deleteStorage = () => deleteDB(DB_NAME)
