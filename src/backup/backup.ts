import { strFromU8, strToU8, unzipSync, zipSync, type Zippable } from 'fflate'
import { OCCASIONS, SHAPES, SLOTS, type AvatarChoice, type Drawing, type SavedLook, type Worn } from '../domain/types.ts'
import { imageType } from '../own/file-type.ts'
import { HEIGHT, WIDTH } from '../own/pixels.ts'

export const FORMAT = 1
export const MAX_UNPACKED = 200 * 1024 * 1024
const MAX_JSON = 20 * 1024 * 1024
const MAX_ENTRIES = 5000

export interface BackupData {
  avatar?: AvatarChoice | undefined
  styleNotes?: boolean | undefined
  looks: SavedLook[]
  drawings: Drawing[]
}

export interface Backup extends BackupData {
  createdAt: string
}

export type BackupProblem = 'broken' | 'foreign' | 'newer' | 'size'

export class BackupError extends Error {
  readonly problem: BackupProblem
  constructor(problem: BackupProblem) {
    super(problem)
    this.problem = problem
  }
}

/** One zip with backup.json and a drawings folder. */
export async function makeBackup(data: BackupData, now: Date): Promise<Blob> {
  const files: Zippable = {}
  const drawings = []
  for (const { image, ...rest } of data.drawings) {
    const file = `drawings/${rest.id}.png`
    // A PNG is already compressed.
    files[file] = [new Uint8Array(await image.arrayBuffer()), { level: 0 }]
    drawings.push({ ...rest, file })
  }
  const { avatar, styleNotes, looks } = data
  const json = { app: 'styleomatic', format: FORMAT, createdAt: now.toISOString(), avatar, styleNotes, looks, drawings }
  // The synchronous version is used on purpose: the other one needs workers, which the security policy blocks.
  return new Blob([zipSync({ 'backup.json': strToU8(JSON.stringify(json, null, 1)), ...files }) as Uint8Array<ArrayBuffer>], {
    type: 'application/zip',
  })
}

function need(ok: unknown): asserts ok {
  if (!ok) throw new BackupError('broken')
}

const isText = (v: unknown, max: number): v is string => typeof v === 'string' && v.length > 0 && v.length <= max
const isId = (v: unknown): v is string => typeof v === 'string' && /^[\w-]{1,64}$/.test(v)
const isDate = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d\d-\d\dT[\d:.]+Z$/.test(v) && !Number.isNaN(Date.parse(v))
const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

function readLook(v: unknown): SavedLook {
  need(isObject(v))
  const { id, name, occasion, outfit, createdAt, updatedAt } = v as unknown as SavedLook
  need(isId(id) && isText(name, 80) && OCCASIONS.includes(occasion) && isDate(createdAt) && isDate(updatedAt))
  need(Array.isArray(outfit) && outfit.length <= 30)
  return {
    id, name, occasion, createdAt, updatedAt,
    outfit: outfit.map((w: unknown): Worn => {
      need(isObject(w) && isId(w.item) && isId(w.colour))
      return { item: w.item, colour: w.colour }
    }),
  }
}

function readDrawing(v: unknown, files: Record<string, Uint8Array>): Drawing {
  need(isObject(v))
  const { id, slot, name, colour, back, createdAt } = v as unknown as Drawing
  need(isId(id) && SLOTS.includes(slot) && isText(name, 80) && isDate(createdAt) && typeof back === 'boolean')
  need(typeof colour === 'string' && /^#[0-9a-f]{6}$/.test(colour))
  const bytes = files[`drawings/${id}.png`]
  need(bytes && bytes.length > 24 && imageType(bytes) === 'image/png')
  const header = new DataView(bytes.buffer, bytes.byteOffset)
  need(header.getUint32(16) === WIDTH && header.getUint32(20) === HEIGHT)
  return { id, slot, name, colour, back, createdAt, image: new Blob([bytes as Uint8Array<ArrayBuffer>], { type: 'image/png' }) }
}

function readAvatar(v: unknown): AvatarChoice | undefined {
  if (v === undefined) return undefined
  need(isObject(v))
  const { shape, skin, face } = v as unknown as AvatarChoice
  need(SHAPES.includes(shape) && isId(skin) && isId(face))
  return { shape, skin, face }
}

const unique = (list: { id: string }[]) => new Set(list.map((x) => x.id)).size === list.length

/** Check a backup file completely and return its contents. Nothing is stored here. */
export function readBackup(zip: Uint8Array): Backup {
  if (zip.length > MAX_UNPACKED) throw new BackupError('size')
  let files: Record<string, Uint8Array>
  let [total, entries] = [0, 0]
  try {
    files = unzipSync(zip, {
      filter({ name, originalSize, size }) {
        total += Math.max(originalSize, size)
        // Checked before unpacking. fflate never writes more than the stated size.
        if (total > MAX_UNPACKED || ++entries > MAX_ENTRIES) throw new BackupError('size')
        if (name.endsWith('/')) return false
        if (name !== 'backup.json' && !/^drawings\/[\w-]+\.png$/.test(name)) throw new BackupError('foreign')
        if (name === 'backup.json' && originalSize > MAX_JSON) throw new BackupError('size')
        return true
      },
    })
  } catch (error) {
    throw error instanceof BackupError ? error : new BackupError('broken')
  }
  const json = files['backup.json']
  if (!json) throw new BackupError('foreign')
  let data: unknown
  try {
    data = JSON.parse(strFromU8(json))
  } catch {
    throw new BackupError('broken')
  }
  if (!isObject(data) || data.app !== 'styleomatic') throw new BackupError('foreign')
  need(Number.isInteger(data.format) && (data.format as number) >= 1)
  if ((data.format as number) > FORMAT) throw new BackupError('newer')
  need(isDate(data.createdAt) && Array.isArray(data.looks) && Array.isArray(data.drawings))
  need(data.styleNotes === undefined || typeof data.styleNotes === 'boolean')
  const looks = data.looks.map(readLook)
  const drawings = data.drawings.map((d) => readDrawing(d, files))
  need(unique(looks) && unique(drawings))
  return { createdAt: data.createdAt, avatar: readAvatar(data.avatar), styleNotes: data.styleNotes, looks, drawings }
}
