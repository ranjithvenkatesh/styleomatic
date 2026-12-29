import { useCallback, useEffect, useRef, useState } from 'react'
import { BATCH_CHARACTERS, MAX_CHANGES, type Change, type SyncAnswer, type SyncRequest } from '../accounts/protocol.ts'
import { AccountError } from './account.ts'
import { MAX_NAME, readAvatar, readDrawing, readLook } from './domain/read.ts'
import type { Account, Received, Storage, Waiting } from './storage/db.ts'

/**
 * Looks, drawings and the avatar are always kept on the device, so the app works
 * offline. With an account, each change is also noted and sent when there is internet.
 */

async function toBase64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer())
  let binary = ''
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(binary)
}

const fromBase64 = (text: string) => new Blob([Uint8Array.from(atob(text), (c) => c.charCodeAt(0))], { type: 'image/png' })

async function toChange(storage: Storage, { kind, id, at, gone }: Waiting): Promise<Change> {
  const nothing: Change = { kind, id, at, value: null }
  if (gone) return nothing
  if (kind === 'avatar') return { ...nothing, value: (await storage.get('avatar')) ?? null }
  if (kind === 'look') {
    const look = await storage.look(id)
    // Copies of copies can have a very long name.
    return { ...nothing, value: look ? { ...look, name: look.name.slice(0, MAX_NAME) } : null }
  }
  const drawing = await storage.drawing(id)
  if (!drawing) return nothing
  const { image, ...value } = drawing
  return { ...nothing, value, image: await toBase64(image) }
}

function toReceived({ kind, id, value, image }: Change): Received[] {
  if (kind === 'look') return [{ kind, id, value: value && readLook(value) }]
  if (kind === 'avatar') return [{ kind, id, value: value && readAvatar(value) }]
  if (kind === 'drawing') return [{ kind, id, value: value && { ...readDrawing(value), image: fromBase64(image!) } }]
  // From a newer version of the app.
  return []
}

/** As many changes as fit into one request. */
async function batch(storage: Storage, waiting: Waiting[]) {
  const sent: Waiting[] = []
  const changes: Change[] = []
  let size = 0
  for (const one of waiting.slice(0, MAX_CHANGES)) {
    const change = await toChange(storage, one)
    size += JSON.stringify(change).length
    if (size > BATCH_CHARACTERS && sent.length > 0) break
    sent.push(one)
    changes.push(change)
  }
  return { sent, changes }
}

/** Send what is waiting and fetch what is new, until both sides have everything. */
export async function syncAll(
  storage: Storage,
  exchange: (request: SyncRequest) => Promise<SyncAnswer>,
  onNews: (gone: string[]) => Promise<void>,
): Promise<void> {
  for (;;) {
    const account = await storage.get('account')
    if (!account || account.signedOut) return
    const { sent, changes } = await batch(storage, await storage.waiting())
    const answer = await exchange({ account: account.id, since: account.cursor, changes })
    const received = answer.changes.flatMap(toReceived)
    const { changed, gone } = await storage.settle(account.id, sent, received, answer.cursor, Date.parse(answer.now) - Date.now())
    if (changed) await onNews(gone)
    // Looked up again, because something can change while sending. Signing out relies on this.
    if (!answer.more && (await storage.waiting()).length === 0) return
  }
}

export type SyncState = 'saving' | 'saved' | 'waiting' | 'full'

/** Two windows of the app must not send the same things at the same time. */
const alone = <T,>(work: () => Promise<T>): Promise<T> =>
  navigator.locks ? (navigator.locks.request('styleomatic-sync', work) as Promise<T>) : work()

/** Keeps the device and the account the same while the app is open. */
export function useSync(
  storage: Storage | null | undefined,
  account: Account | undefined,
  exchange: (request: SyncRequest) => Promise<SyncAnswer>,
  onNews: (gone: string[]) => Promise<void>,
  onSignedOut: () => void,
) {
  const [state, setState] = useState<SyncState>('saving')
  const latest = useRef({ onNews, onSignedOut })
  latest.current = { onNews, onSignedOut }
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const active = Boolean(storage && account && !account.signedOut)

  /** True once everything is in the account. */
  const syncNow = useCallback(async (): Promise<boolean> => {
    if (!storage || !active) return false
    clearTimeout(timer.current)
    setState('saving')
    try {
      await alone(() => syncAll(storage, exchange, (gone) => latest.current.onNews(gone)))
      setState('saved')
      return true
    } catch (error) {
      const problem = error instanceof AccountError ? error.problem : 'failed'
      setState(problem === 'full' ? 'full' : 'waiting')
      if (problem === 'signedOut') {
        await storage.markSignedOut().catch(() => {})
        latest.current.onSignedOut()
      }
      return false
    }
  }, [storage, active, exchange])

  /** Call after every change. Waits a moment, because changes often come in groups. */
  const syncSoon = useCallback(() => {
    if (!active) return
    setState('saving')
    clearTimeout(timer.current)
    timer.current = setTimeout(() => void syncNow(), 1000)
  }, [active, syncNow])

  useEffect(() => {
    if (!active) return
    const now = () => void syncNow()
    // Also when leaving the app: phones may close it soon after.
    addEventListener('online', now)
    document.addEventListener('visibilitychange', now)
    now()
    return () => {
      clearTimeout(timer.current)
      removeEventListener('online', now)
      document.removeEventListener('visibilitychange', now)
    }
  }, [active, syncNow])

  return { syncState: state, syncNow, syncSoon }
}
