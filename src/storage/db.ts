import { deleteDB, openDB, type DBSchema, type IDBPDatabase, type IDBPTransaction } from 'idb'
import type { Kind, Session } from '../../accounts/protocol.ts'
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
  /** Only while signed in. */
  account: Account
}

export interface Account extends Session {
  /** Every change up to this number is on this device. */
  cursor: number
  /** How far the clock of the service is ahead of this device, in milliseconds. */
  ahead: number
  /** The session ended. Changes wait until the person signs in again. */
  signedOut?: boolean
}

/** Something that still has to go to the account. */
export interface Waiting {
  key: string
  kind: Kind
  id: string
  at: string
  gone: boolean
}

/** Something that came from the account. */
export type Received = { id: string; kind: Kind } & (
  | { kind: 'look'; value: SavedLook | null }
  | { kind: 'drawing'; value: Drawing | null }
  | { kind: 'avatar'; value: AvatarChoice | null }
)

interface Schema extends DBSchema {
  settings: { key: keyof Settings; value: Settings[keyof Settings] }
  looks: { key: string; value: SavedLook }
  drawings: { key: string; value: StoredDrawing }
  changes: { key: string; value: Waiting }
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
  (db) => {
    db.createObjectStore('changes', { keyPath: 'key' })
  },
]

type Write = IDBPTransaction<Schema, ('settings' | 'looks' | 'drawings' | 'changes')[], 'readwrite'>

/** Without an account nothing is noted, because nothing leaves the device. */
async function note(tx: Write, kind: Kind, id: string, gone = false, at?: string) {
  const account = (await tx.objectStore('settings').get('account')) as Account | undefined
  if (!account) return
  await tx.objectStore('changes').put({
    key: `${kind}/${id}`, kind, id, gone,
    at: at ?? new Date(Date.now() + account.ahead).toISOString(),
  })
}

export type Storage = Awaited<ReturnType<typeof openStorage>>

export async function openStorage(upgrades: readonly Upgrade[] = UPGRADES) {
  const db: IDBPDatabase<Schema> = await openDB<Schema>(DB_NAME, upgrades.length, {
    upgrade(database, from, _to, tx) {
      for (const upgrade of upgrades.slice(from)) upgrade(database, tx)
    },
    // Another tab has a newer version: let it upgrade.
    blocking: () => db.close(),
  })

  /** Everything in `work` is written, or nothing. */
  async function write<T>(work: (tx: Write) => Promise<T>): Promise<T> {
    const tx = db.transaction(['settings', 'looks', 'drawings', 'changes'], 'readwrite')
    tx.done.catch(() => {})
    try {
      const result = await work(tx)
      await tx.done
      return result
    } catch (error) {
      try {
        tx.abort()
      } catch {
        // The browser has already cancelled the whole step.
      }
      throw error
    }
  }

  return {
    db,
    close: () => db.close(),
    async get<K extends keyof Settings>(key: K): Promise<Settings[K] | undefined> {
      return (await db.get('settings', key)) as Settings[K] | undefined
    },
    async set<K extends keyof Settings>(key: K, value: Settings[K]): Promise<void> {
      await write(async (tx) => {
        await tx.objectStore('settings').put(value, key)
        if (key === 'avatar') await note(tx, 'avatar', 'avatar')
      })
    },
    /** Newest first. */
    async looks(): Promise<SavedLook[]> {
      return (await db.getAll('looks')).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    },
    async putLook(look: SavedLook): Promise<void> {
      await write(async (tx) => {
        await tx.objectStore('looks').put(look)
        await note(tx, 'look', look.id)
      })
    },
    async drawings(): Promise<Drawing[]> {
      return (await db.getAll('drawings')).map(unpack).sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    },
    async putDrawing(drawing: Drawing): Promise<void> {
      const packed = await pack(drawing)
      await write(async (tx) => {
        await tx.objectStore('drawings').put(packed)
        await note(tx, 'drawing', drawing.id)
      })
    },
    async deleteDrawing(id: string): Promise<void> {
      await write(async (tx) => {
        await tx.objectStore('drawings').delete(id)
        await note(tx, 'drawing', id, true)
      })
    },
    /** Replace all data in one step: either everything is written or nothing. */
    async replaceAll(data: { settings: Partial<Settings>; looks: SavedLook[]; drawings: Drawing[] }): Promise<void> {
      // Done first: a transaction ends as soon as it has to wait for something else.
      const packed = await Promise.all(data.drawings.map(pack))
      await write(async (tx) => {
        const [settings, looks, drawings] = [tx.objectStore('settings'), tx.objectStore('looks'), tx.objectStore('drawings')]
        const account = await settings.get('account')
        const [oldLooks, oldDrawings] = [await looks.getAllKeys(), await drawings.getAllKeys()]
        await Promise.all([settings.clear(), looks.clear(), drawings.clear()])
        // Restoring a backup does not sign anyone out.
        for (const [key, value] of Object.entries({ ...data.settings, account })) if (value !== undefined) await settings.put(value, key as keyof Settings)
        for (const id of oldLooks) await note(tx, 'look', id, true)
        for (const id of oldDrawings) await note(tx, 'drawing', id, true)
        // What is in the backup replaces the note that it is gone.
        for (const look of data.looks) {
          await looks.put(look)
          await note(tx, 'look', look.id)
        }
        for (const drawing of packed) {
          await drawings.put(drawing)
          await note(tx, 'drawing', drawing.id)
        }
        if (data.settings.avatar) await note(tx, 'avatar', 'avatar')
      })
    },
    async deleteLook(id: string): Promise<void> {
      await write(async (tx) => {
        await tx.objectStore('looks').delete(id)
        await note(tx, 'look', id, true)
      })
    },

    /** Signed in: everything on this device goes to the account, unless the account has something newer. */
    async startAccount(session: Session): Promise<void> {
      await write(async (tx) => {
        const old = (await tx.objectStore('settings').get('account')) as Account | undefined
        // Signed in again: carry on where it stopped.
        const same = old?.id === session.id
        await tx.objectStore('settings').put({ ...session, cursor: same ? old.cursor : 0, ahead: same ? old.ahead : 0 }, 'account')
        if (same) return
        await tx.objectStore('changes').clear()
        for (const look of await tx.objectStore('looks').getAll()) await note(tx, 'look', look.id, false, look.updatedAt)
        for (const drawing of await tx.objectStore('drawings').getAll()) await note(tx, 'drawing', drawing.id, false, drawing.createdAt)
        // An avatar in the account always wins over the one just made to get into the app.
        if (await tx.objectStore('settings').get('avatar')) await note(tx, 'avatar', 'avatar', false, new Date(0).toISOString())
      })
    },
    async markSignedOut(): Promise<void> {
      await write(async (tx) => {
        const account = (await tx.objectStore('settings').get('account')) as Account | undefined
        if (account) await tx.objectStore('settings').put({ ...account, signedOut: true }, 'account')
      })
    },
    /** Deletions first: they still work when the account is full. */
    async waiting(): Promise<Waiting[]> {
      return (await db.getAll('changes')).sort((a, b) => Number(b.gone) - Number(a.gone) || a.at.localeCompare(b.at))
    },
    async look(id: string): Promise<SavedLook | undefined> {
      return db.get('looks', id)
    },
    async drawing(id: string): Promise<Drawing | undefined> {
      const found = await db.get('drawings', id)
      return found && unpack(found)
    },
    /** After an answer from the account: forget what was sent, and store what is new. */
    async settle(accountId: string, sent: Waiting[], received: Received[], cursor: number, ahead: number): Promise<{ changed: boolean; gone: string[] }> {
      const ready = await Promise.all(received.map(async (r) => ({ ...r, picture: r.kind === 'drawing' && r.value ? await pack(r.value) : undefined })))
      return write(async (tx) => {
        const settings = tx.objectStore('settings')
        const account = (await settings.get('account')) as Account | undefined
        const result = { changed: false, gone: [] as string[] }
        // Signed out in the meantime, maybe in another window.
        if (account?.id !== accountId) return result
        const changes = tx.objectStore('changes')
        for (const { key, at } of sent) if ((await changes.get(key))?.at === at) await changes.delete(key)
        for (const { picture, ...r } of ready) {
          // Changed here since then. That is newer and will be sent next.
          if (await changes.get(`${r.kind}/${r.id}`)) continue
          result.changed = true
          if (r.kind === 'avatar') {
            if (r.value) await settings.put(r.value, 'avatar')
          } else if (r.kind === 'look') {
            await (r.value ? tx.objectStore('looks').put(r.value) : tx.objectStore('looks').delete(r.id))
          } else if (picture) await tx.objectStore('drawings').put(picture)
          else {
            await tx.objectStore('drawings').delete(r.id)
            result.gone.push(r.id)
          }
        }
        await settings.put({ ...account, cursor, ahead }, 'account')
        return result
      })
    },
  }
}

export const deleteStorage = () => deleteDB(DB_NAME)
