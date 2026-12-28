import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate'
import { describe, expect, it } from 'vitest'
import { BackupError, makeBackup, MAX_UNPACKED, readBackup, type BackupData } from '../../src/backup/backup.ts'
import { backupDue, remindLater } from '../../src/domain/reminder.ts'
import type { Drawing, SavedLook } from '../../src/domain/types.ts'

const NOW = new Date('2026-12-28T12:00:00.000Z')

/** Only the start of a PNG: this check looks at type and size. */
function png(width = 800, height = 1720) {
  const bytes = new Uint8Array(40)
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  new DataView(bytes.buffer).setUint32(16, width)
  new DataView(bytes.buffer).setUint32(20, height)
  return bytes
}
const drawing: Drawing = {
  id: 'd1', slot: 'top', name: 'Blitz', colour: '#2f9e8f', back: true, createdAt: '2026-12-01T10:00:00.000Z', image: new Blob([png()], { type: 'image/png' }),
}
const look: SavedLook = {
  id: 'l1', name: 'Übung „1“', occasion: 'party', outfit: [{ item: 'own-d1', colour: 'own' }],
  createdAt: '2026-12-02T10:00:00.000Z', updatedAt: '2026-12-03T10:00:00.000Z',
}
const data: BackupData = { avatar: { shape: 'e', skin: 'skin-2', face: 'face-grin' }, styleNotes: false, looks: [look], drawings: [drawing] }
const bytes = async (d = data) => new Uint8Array(await (await makeBackup(d, NOW)).arrayBuffer())

/** A backup with its JSON changed. */
async function changed(change: (json: any) => void, extra: Record<string, Uint8Array> = {}) {
  const files = unzipSync(await bytes())
  const json = JSON.parse(strFromU8(files['backup.json']!))
  change(json)
  return zipSync({ ...files, 'backup.json': strToU8(JSON.stringify(json)), ...extra })
}
const problem = (zip: Uint8Array) => {
  try {
    readBackup(zip)
  } catch (error) {
    return error instanceof BackupError ? error.problem : error
  }
  return 'accepted'
}

describe('backup', () => {
  it('holds backup.json with a format version, and the drawings as PNG files', async () => {
    const files = unzipSync(await bytes())
    expect(Object.keys(files).sort()).toEqual(['backup.json', 'drawings/d1.png'])
    expect(JSON.parse(strFromU8(files['backup.json']!))).toMatchObject({ app: 'styleomatic', format: 1, createdAt: NOW.toISOString() })
  })

  it('comes back the same', async () => {
    const back = readBackup(await bytes())
    expect(back).toMatchObject({ avatar: data.avatar, styleNotes: false, looks: [look], createdAt: NOW.toISOString() })
    const { image, ...rest } = back.drawings[0]!
    const { image: before, ...expected } = drawing
    expect(rest).toEqual(expected)
    expect(new Uint8Array(await image.arrayBuffer())).toEqual(new Uint8Array(await before.arrayBuffer()))
  })

  it('works for an app that is still empty', async () => {
    expect(readBackup(await bytes({ looks: [], drawings: [] }))).toMatchObject({ looks: [], drawings: [] })
  })

  it('refuses damaged, foreign and newer files', async () => {
    const good = await bytes()
    expect(problem(good.slice(0, -30))).toBe('broken')
    expect(problem(strToU8('hello'))).toBe('broken')
    expect(problem(zipSync({ 'photo.jpg': png() }))).toBe('foreign')
    expect(problem(zipSync({ 'backup.json': strToU8('{"app":"other"}') }))).toBe('foreign')
    expect(problem(zipSync({ 'backup.json': strToU8('{') }))).toBe('broken')
    expect(problem(await changed(() => {}, { '../evil.js': png() }))).toBe('foreign')
    expect(problem(await changed((j) => (j.format = 2)))).toBe('newer')
  })

  it.each<[string, (json: any) => void]>([
    ['a look without a name', (j) => delete j.looks[0].name],
    ['an unknown occasion', (j) => (j.looks[0].occasion = 'work')],
    ['an outfit that is not a list', (j) => (j.looks[0].outfit = 'x')],
    ['two looks with one id', (j) => j.looks.push(j.looks[0])],
    ['an unknown slot', (j) => (j.drawings[0].slot = 'tail')],
    ['an id with code in it', (j) => (j.drawings[0].id = '"><script>')],
    ['a colour with code in it', (j) => (j.drawings[0].colour = 'url(x)')],
    ['a drawing without its picture', (j) => (j.drawings[0].id = 'd2')],
    ['an unknown body shape', (j) => (j.avatar.shape = 'z')],
    ['a broken date', (j) => (j.createdAt = 'yesterday')],
  ])('refuses %s', async (_, change) => expect(problem(await changed(change))).toBe('broken'))

  it('refuses pictures of another type or size', async () => {
    expect(problem(await changed(() => {}, { 'drawings/d1.png': strToU8('<svg xmlns="http://www.w3.org/2000/svg"/>') }))).toBe('broken')
    expect(problem(await changed(() => {}, { 'drawings/d1.png': png(9000, 9000) }))).toBe('broken')
  })

  it('refuses more than 200 MB unpacked before unpacking it', () => {
    let n = 1
    const noise = Uint8Array.from({ length: 300_000 }, () => (n = (n * 48271) % 2147483647) >> 8)
    const zip = zipSync({ 'backup.json': noise })
    // Claim a huge size in the zip's table of contents, still possible for this much packed data.
    const view = new DataView(zip.buffer)
    for (let i = 0; i < zip.length - 4; i++) if (view.getUint32(i, true) === 0x02014b50) view.setUint32(i + 24, MAX_UNPACKED + 1, true)
    expect(problem(zip)).toBe('size')
  })
})

describe('backup reminder', () => {
  const looks = Array.from({ length: 3 }, (_, i) => ({ updatedAt: `2026-12-0${i + 1}T10:00:00.000Z` }))
  const due = (more: object) => backupDue({ looks, drawings: [], ...more }, NOW)

  it('appears only when there is something new to lose', () => {
    expect(due({})).toBe(true)
    expect(due({ looks: looks.slice(1) })).toBe(false)
    expect(due({ lastBackup: '2026-12-20T10:00:00.000Z' })).toBe(false)
    expect(due({ lastBackup: '2026-11-01T10:00:00.000Z' })).toBe(true)
    expect(backupDue({ looks, drawings: [], lastBackup: '2026-12-03T10:00:00.000Z' }, new Date('2027-03-01'))).toBe(false)
  })

  it('stays away for a month after "later"', () => {
    const hintAfter = remindLater(NOW)
    expect(due({ hintAfter })).toBe(false)
    expect(backupDue({ looks, drawings: [], hintAfter }, new Date('2027-02-01'))).toBe(true)
  })
})
