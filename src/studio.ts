import { useCallback, useEffect, useMemo, useState } from 'react'
import { change, redo, startHistory, undo, type History } from './domain/history.ts'
import { blankOutfit, restore } from './domain/outfit.ts'
import type { AvatarChoice, Catalogue, Occasion, Outfit, SavedLook, Slot } from './domain/types.ts'
import { openStorage, type Settings, type Storage } from './storage/db.ts'
import { text } from './text.ts'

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

/** Everything the screens share: avatar, current look, saved looks. */
export function useStudio(catalogue: Catalogue) {
  const [storage, setStorage] = useState<Storage | null>()
  const [avatar, setAvatarState] = useState<AvatarChoice>()
  const [history, setHistory] = useState<History<Outfit>>(() => startHistory(blankOutfit(catalogue)))
  const [lookId, setLookId] = useState<string>()
  const [hasDraft, setHasDraft] = useState(false)
  const [locked, setLocked] = useState<ReadonlySet<Slot>>(new Set())
  const [styleNotes, setStyleNotesState] = useState(true)
  const [looks, setLooks] = useState<SavedLook[]>([])
  const [message, setMessage] = useState<string>()

  useEffect(() => {
    let active = true
    let opened: Storage | undefined
    const load = async () => {
      opened = await openStorage()
      const [a, notes, draft, saved] = await Promise.all([
        opened.get('avatar'), opened.get('styleNotes'), opened.get('draft'), opened.looks(),
      ])
      if (!active) return opened.close()
      setAvatarState(validAvatar(catalogue, a))
      setStyleNotesState(notes ?? true)
      setLooks(saved)
      if (draft) {
        setHistory(startHistory(restore(catalogue, draft.outfit)))
        setLookId(draft.lookId)
        setHasDraft(true)
      }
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
  }, [catalogue])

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
  const store = async (work: (s: Storage) => Promise<void>): Promise<boolean> => {
    if (!storage) {
      setMessage(text.storageFailed)
      return false
    }
    try {
      await work(storage)
      setLooks(await storage.looks())
      return true
    } catch {
      setMessage(text.saveFailed)
      return false
    }
  }

  const currentLook = looks.find((l) => l.id === lookId)

  return {
    loaded: storage !== undefined,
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
  }
}

export type Studio = ReturnType<typeof useStudio>
