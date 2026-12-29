import { Buffer } from 'node:buffer'
import { EMAIL, LIMITS } from '../feedback/check.ts'
import { isDate, isDrawingImage, isId, isObject, need, readAvatar, readDrawing, readLook } from '../src/domain/read.ts'
import { MAX_CHANGES, MAX_IMAGE, type Kind, type LinkRequest } from './protocol.ts'

/** A checked change, ready to be stored. */
export interface Entry {
  kind: Kind
  id: string
  at: string
  body: string | null
  image: Buffer | null
}

export function readLinkRequest(input: unknown): LinkRequest | undefined {
  if (!isObject(input) || typeof input.email !== 'string') return undefined
  const email = input.email.trim().toLowerCase()
  if (email.length > LIMITS.email || !EMAIL.test(email)) return undefined
  return { email, language: input.language === 'en' ? 'en' : 'de' }
}

const READ = { look: readLook, drawing: readDrawing, avatar: readAvatar }

function readChange(v: unknown): Entry {
  need(isObject(v))
  const { kind, id, at, value, image } = v
  need(kind === 'look' || kind === 'drawing' || kind === 'avatar')
  need(isId(id) && isDate(at) && (kind !== 'avatar' || id === 'avatar'))
  // The same form for every date, so that they can be compared as text.
  const entry: Entry = { kind, id, at: new Date(at).toISOString(), body: null, image: null }
  if (value === null) return entry
  const read = READ[kind](value)
  need(kind === 'avatar' || (read as { id: string }).id === id)
  const body = JSON.stringify(read)
  if (kind !== 'drawing') return { ...entry, body }
  need(typeof image === 'string' && image.length <= (MAX_IMAGE * 4) / 3 + 4)
  const bytes = Buffer.from(image, 'base64')
  need(isDrawingImage(bytes))
  return { ...entry, body, image: bytes }
}

/** Throws if anything is wrong, so half a request is never stored. */
export function readSync(input: unknown): { account: string; since: number; entries: Entry[] } {
  need(isObject(input))
  const { account, since, changes } = input
  need(isId(account))
  need(Number.isSafeInteger(since) && (since as number) >= 0)
  need(Array.isArray(changes) && changes.length <= MAX_CHANGES)
  return { account, since: since as number, entries: changes.map(readChange) }
}
