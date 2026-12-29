import { useCallback, useEffect, useMemo, useState } from 'react'
import { makeBackup, type Backup } from './backup/backup.ts'
import { change, mapHistory, redo, startHistory, undo, type History } from './domain/history.ts'
import { blankOutfit, restore } from './domain/outfit.ts'
import type { AvatarChoice, Catalogue, Drawing, Occasion, Outfit, SavedLook, Slot } from './domain/types.ts'
import { remindLater } from './domain/reminder.ts'
import { download } from './download.ts'
import { dropOwn } from './drawings.ts'
import { askForLastingStorage } from './install.ts'
import { itemIdOf, withDrawings } from './own/registry.ts'
import { go } from './route.ts'
import { deleteStorage, openStorage, type Settings, type Storage } from './storage/db.ts'
import { forgetLanguage, text } from './text.ts'

const pick = <T,>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)]!

/** The first suggestion is random, so no body shape is presented as the normal one. */
export const randomAvatar = (c: Catalogue): AvatarChoice => ({
  shape: pick(c.shapes).id,
  skin: pick(c.skins).id,
  face: pick(c.faces).id,
})

function validAvatar(c: Catalogue, a: AvatarChoice | undefined): AvatarChoice | undefined {
  if (!a || !c.shapes.some((s) => s.id === a.shape)) return undefined
  return {
    shape: a.shape,
    skin: c.skins.some((s) => s.id === a.skin) ? a.skin : c.skins[0]!.id,
    face: c.faces.some((f) => f.id === a.face) ? a.face : c.faces[0]!.id,
  }
}

type Hints = Partial<Pick<Settings, 'lastBackup' | 'installHintSeen' | 'backupHintAfter'>>

/** Everything the screens share: avatar, current look, saved looks and own drawings. */
export function useStudio(builtIn: Catalogue) {
  const [storage, setStorage] = useState<Storage | null>()
  const [avatar, setAvatarState] = useState<AvatarChoice>()
  const [history, setHistory] = useState<History<Outfit>>(() => startHistory(blankOutfit(builtIn)))
  const [lookId, setLookId] = useState<string>()
  const [hasDraft, setHasDraft] = useState(false)
  const [locked, setLocked] = useState<ReadonlySet<Slot>>(new Set())
  const [styleNotes, setStyleNotesState] = useState(true)
  const [looks, setLooks] = useState<SavedLook[]>([])
  const [drawings, setDrawings] = useState<Drawing[]>([])
  const [hints, setHints] = useState<Hints>({})
  const [message, setMessage] = useState<string>()
  /** Goes up when all data was replaced, so everything is read again. */
  const [round, setRound] = useState(0)
  const catalogue = useMemo(() => withDrawings(builtIn, drawings), [builtIn, drawings])

  useEffect(() => {
    let active = true
    let opened: Storage | undefined
    const load = async () => {
      opened = await openStorage()
      const [a, notes, draft, saved, own, lastBackup, installHintSeen, backupHintAfter] = await Promise.all([
        opened.get('avatar'), opened.get('styleNotes'), opened.get('draft'), opened.looks(), opened.drawings(),
        opened.get('lastBackup'), opened.get('installHintSeen'), opened.get('backupHintAfter'),
      ])
      if (!active) return opened.close()
      setAvatarState(validAvatar(builtIn, a))
      setStyleNotesState(notes ?? true)
      setLooks(saved)
      setDrawings(own)
      setHints({
        ...(lastBackup && { lastBackup }),
        ...(installHintSeen && { installHintSeen }),
        ...(backupHintAfter && { backupHintAfter }),
      })
      setHistory(startHistory(restore(withDrawings(builtIn, own), draft?.outfit ?? [])))
      setLookId(draft?.lookId)
      setHasDraft(Boolean(draft))
      setLocked(new Set())
      setStorage(opened)
    }
    load().catch(() => {
      if (!active) return
      setStorage(null)
      setMessage(text.storageFailed)
    })
    return () => {
      active = false
      opened?.close()
    }
  }, [builtIn, round])

  const remember = useCallback(
    <K extends keyof Settings>(key: K, value: Settings[K]) => {
      storage?.set(key, value).catch(() => setMessage(text.storageFailed))
    },
    [storage],
  )

  const outfit = history.present
  useEffect(() => {
    if (hasDraft) remember('draft', { outfit: [...outfit], ...(lookId && { lookId }) })
  }, [outfit, lookId, hasDraft, remember])

  const actions = useMemo(
    () => ({
      setMessage,
      setAvatar(next: AvatarChoice) {
        setAvatarState(next)
        remember('avatar', next)
      },
      setStyleNotes(on: boolean) {
        setStyleNotesState(on)
        remember('styleNotes', on)
      },
      /** Begin another look. This starts a new history. */
      begin(next: Outfit, id?: string) {
        setHistory(startHistory(restore(catalogue, next)))
        setLookId(id)
        setLocked(new Set())
        setHasDraft(true)
      },
      wear: (update: (o: Outfit) => Outfit) => setHistory((h) => change(h, update(h.present))),
      undo: () => setHistory(undo),
      redo: () => setHistory(redo),
      toggleLock: (slot: Slot) =>
        setLocked((old) => {
          const next = new Set(old)
          if (!next.delete(slot)) next.add(slot)
          return next
        }),
    }),
    [catalogue, remember],
  )

  /** Write to the device first and show the result only once it is safe there. */
  const store = async (work: (s: Storage) => Promise<void>, failed = text.saveFailed): Promise<boolean> => {
    if (!storage) {
      setMessage(text.storageFailed)
      return false
    }
    try {
      await work(storage)
      setLooks(await storage.looks())
      setDrawings(await storage.drawings())
      return true
    } catch {
      setMessage(failed)
      return false
    }
  }

  const hint = <K extends keyof Hints & keyof Settings>(key: K, value: Settings[K]) => {
    setHints((old) => ({ ...old, [key]: value }))
    remember(key, value)
  }

  const currentLook = looks.find((l) => l.id === lookId)

  return {
    loaded: storage !== undefined,
    ...hints,
    catalogue, drawings,
    avatar, outfit, locked, looks, currentLook, hasDraft, styleNotes, message,
    canUndo: history.past.length > 0,
    canRedo: history.future.length > 0,
    ...actions,

    async saveLook(name: string, occasion: Occasion, asNew: boolean) {
      const now = new Date().toISOString()
      const old = asNew ? undefined : currentLook
      const look: SavedLook = {
        id: old?.id ?? crypto.randomUUID(),
        name, occasion, outfit: [...outfit],
        createdAt: old?.createdAt ?? now,
        updatedAt: now,
      }
      if (!(await store((s) => s.putLook(look)))) return
      void askForLastingStorage()
      setLookId(look.id)
      setHasDraft(true)
      setMessage(text.save.done(name))
    },
    renameLook: (look: SavedLook, name: string, occasion: Occasion) =>
      store((s) => s.putLook({ ...look, name, occasion, updatedAt: new Date().toISOString() })),
    copyLook(look: SavedLook) {
      const now = new Date().toISOString()
      return store((s) =>
        s.putLook({ ...look, id: crypto.randomUUID(), name: text.looks.copyName(look.name), createdAt: now, updatedAt: now }),
      )
    },
    async deleteLook(look: SavedLook) {
      if ((await store((s) => s.deleteLook(look.id))) && lookId === look.id) setLookId(undefined)
    },

    async addDrawing(details: Omit<Drawing, 'id' | 'createdAt'>): Promise<Drawing | undefined> {
      const drawing: Drawing = { ...details, id: crypto.randomUUID(), createdAt: new Date().toISOString() }
      if (!(await store((s) => s.putDrawing(drawing), text.drawings.saveFailed))) return undefined
      void askForLastingStorage()
      return drawing
    },
    updateDrawing: (drawing: Drawing, details: Pick<Drawing, 'name' | 'back'>) =>
      store((s) => s.putDrawing({ ...drawing, ...details }), text.drawings.saveFailed),
    async deleteDrawing(drawing: Drawing) {
      if (!(await store((s) => s.deleteDrawing(drawing.id), text.drawings.saveFailed))) return
      const id = itemIdOf(drawing)
      // Undo must not bring it back.
      setHistory((h) => mapHistory(h, (o) => (o.some((w) => w.item === id) ? restore(catalogue, o.filter((w) => w.item !== id)) : o)))
      dropOwn(id)
    },

    installHintDone: () => hint('installHintSeen', true),
    remindLater: () => hint('backupHintAfter', remindLater(new Date())),
    async exportBackup() {
      const now = new Date()
      download(await makeBackup({ avatar, styleNotes, looks, drawings }, now), text.settings.backupFile(now))
      hint('lastBackup', now.toISOString())
    },
    /** Swap everything for the contents of a checked backup: all of it or nothing. */
    async importBackup(backup: Backup) {
      if (!storage) return setMessage(text.storageFailed)
      const { redrawPng } = await import('./own/canvas.ts')
      const own: Drawing[] = []
      for (const d of backup.drawings) own.push({ ...d, image: await redrawPng(d.image) })
      const settings: Partial<Settings> = {
        ...(backup.avatar && { avatar: backup.avatar }),
        ...(backup.styleNotes !== undefined && { styleNotes: backup.styleNotes }),
        lastBackup: backup.createdAt,
        ...(hints.installHintSeen && { installHintSeen: true }),
      }
      try {
        await storage.replaceAll({ settings, looks: backup.looks, drawings: own })
      } catch {
        return setMessage(text.settings.importFailed)
      }
      dropOwn()
      setRound((n) => n + 1)
      setMessage(text.settings.imported)
      go('looks')
    },
    /** Removes only what this app stored. Other apps on the domain keep theirs. */
    async deleteEverything() {
      storage?.close()
      try {
        await deleteStorage()
        dropOwn()
        forgetLanguage()
        setMessage(text.settings.deleted)
        go('start')
      } catch {
        setMessage(text.settings.deleteFailed)
      }
      setRound((n) => n + 1)
    },
  }
}

export type Studio = ReturnType<typeof useStudio>
