import { imageType } from '../own/file-type.ts'
import { HEIGHT, WIDTH } from '../own/pixels.ts'
import { OCCASIONS, SHAPES, SLOTS, type AvatarChoice, type Drawing, type SavedLook, type Worn } from './types.ts'

/** Checks data from outside: a backup file, or what an app sends to the account service. */

export function need(ok: unknown): asserts ok {
  if (!ok) throw new Error('The data is damaged')
}

export const MAX_NAME = 80

const isText = (v: unknown, max: number): v is string => typeof v === 'string' && v.length > 0 && v.length <= max
export const isId = (v: unknown): v is string => typeof v === 'string' && /^[\w-]{1,64}$/.test(v)
export const isDate = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d\d-\d\dT[\d:.]+Z$/.test(v) && !Number.isNaN(Date.parse(v))
export const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

export function readLook(v: unknown): SavedLook {
  need(isObject(v))
  const { id, name, occasion, outfit, createdAt, updatedAt } = v as unknown as SavedLook
  need(isId(id) && isText(name, MAX_NAME) && OCCASIONS.includes(occasion) && isDate(createdAt) && isDate(updatedAt))
  need(Array.isArray(outfit) && outfit.length <= 30)
  return {
    id, name, occasion, createdAt, updatedAt,
    outfit: outfit.map((w: unknown): Worn => {
      need(isObject(w) && isId(w.item) && isId(w.colour))
      return { item: w.item, colour: w.colour }
    }),
  }
}

/** Everything about a drawing except the picture itself. */
export function readDrawing(v: unknown): Omit<Drawing, 'image'> {
  need(isObject(v))
  const { id, slot, name, colour, back, createdAt } = v as unknown as Drawing
  need(isId(id) && SLOTS.includes(slot) && isText(name, MAX_NAME) && isDate(createdAt) && typeof back === 'boolean')
  need(typeof colour === 'string' && /^#[0-9a-f]{6}$/.test(colour))
  return { id, slot, name, colour, back, createdAt }
}

/** A PNG at the size the app makes. */
export function isDrawingImage(bytes: Uint8Array): boolean {
  if (bytes.length <= 24 || imageType(bytes) !== 'image/png') return false
  const header = new DataView(bytes.buffer, bytes.byteOffset)
  return header.getUint32(16) === WIDTH && header.getUint32(20) === HEIGHT
}

export function readAvatar(v: unknown): AvatarChoice {
  need(isObject(v))
  const { shape, skin, face } = v as unknown as AvatarChoice
  need(SHAPES.includes(shape) && isId(skin) && isId(face))
  return { shape, skin, face }
}
