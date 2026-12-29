import { strFromU8, strToU8, unzipSync, zipSync, type Zippable } from 'fflate'
import { isDate, isDrawingImage, isObject, need, readAvatar, readDrawing, readLook } from '../domain/read.ts'
import type { AvatarChoice, Drawing, SavedLook } from '../domain/types.ts'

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

const unique = (list: { id: string }[]) => new Set(list.map((x) => x.id)).size === list.length

function withImage(v: unknown, files: Record<string, Uint8Array>): Drawing {
  const details = readDrawing(v)
  const bytes = files[`drawings/${details.id}.png`]
  need(bytes && isDrawingImage(bytes))
  return { ...details, image: new Blob([bytes as Uint8Array<ArrayBuffer>], { type: 'image/png' }) }
}

/** Check a backup file completely and return its contents. Nothing is stored here. */
export function readBackup(zip: Uint8Array): Backup {
  try {
    return read(zip)
  } catch (error) {
    throw error instanceof BackupError ? error : new BackupError('broken')
  }
}

function read(zip: Uint8Array): Backup {
  if (zip.length > MAX_UNPACKED) throw new BackupError('size')
  let [total, entries] = [0, 0]
  const files = unzipSync(zip, {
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
  const json = files['backup.json']
  if (!json) throw new BackupError('foreign')
  const data: unknown = JSON.parse(strFromU8(json))
  if (!isObject(data) || data.app !== 'styleomatic') throw new BackupError('foreign')
  need(Number.isInteger(data.format) && (data.format as number) >= 1)
  if ((data.format as number) > FORMAT) throw new BackupError('newer')
  need(isDate(data.createdAt) && Array.isArray(data.looks) && Array.isArray(data.drawings))
  need(data.styleNotes === undefined || typeof data.styleNotes === 'boolean')
  const looks = data.looks.map(readLook)
  const drawings = data.drawings.map((d) => withImage(d, files))
  need(unique(looks) && unique(drawings))
  return { createdAt: data.createdAt, avatar: data.avatar === undefined ? undefined : readAvatar(data.avatar), styleNotes: data.styleNotes, looks, drawings }
}
