import type { Page } from '@playwright/test'
import { addDrawing, avatar, downloaded, expect, item, paint, reload, saveAs, slot, startBlank, test, worn } from './fixtures.ts'

const SHIRT = 'colour #2f9e8f; rect 270 420 260 340'

/** The own drawing on the avatar, as pixels of the 800 x 1720 picture. */
const pixels = (page: Page) =>
  avatar(page).locator('[data-layer^="own/"] image').evaluateHandle(async (el) => {
    const image = new Image()
    image.src = el.getAttribute('href')!
    await image.decode()
    const canvas = Object.assign(document.createElement('canvas'), { width: 800, height: 1720 })
    const ctx = canvas.getContext('2d')!
    ctx.drawImage(image, 0, 0)
    return ctx.getImageData(0, 0, 800, 1720)
  })

/** Colour at a point of the avatar's 400 x 860 canvas. */
const pixel = async (page: Page, x: number, y: number) =>
  (await pixels(page)).evaluate(({ data }, i) => [...data.slice(i, i + 4)], (y * 2 * 800 + x * 2) * 4)

/** Painted green, give or take what JPEG changes. */
const close = (colour: number[]) => [47, 158, 143, 255].every((v, i) => Math.abs(v - colour[i]!) <= 3)

/** Highest and lowest visible row, to the nearest 10. Shape 3 is slightly taller than the template. */
const bounds = async (page: Page) =>
  (await pixels(page)).evaluate(({ data }) => {
    const rows: number[] = []
    for (let i = 3; i < data.length; i += 4) if (data[i]! > 0) rows.push(Math.floor(i / 4 / 800) / 2)
    return { top: Math.round(rows[0]! / 10) * 10, bottom: Math.round(rows.at(-1)! / 10) * 10 }
  })

test('draws on a template, wears it, and it fits every shape, front and back', async ({ page }) => {
  await startBlank(page)
  await page.getByRole('button', { name: 'Selbst zeichnen' }).click()
  const template = await downloaded(page, 'Vorlage herunterladen')
  expect(template.name).toBe('Styleomatic-Vorlage-Oberteil.png')
  expect([template.data.readUInt32BE(16), template.data.readUInt32BE(20)]).toEqual([800, 1720])
  await page.getByRole('button', { name: 'Abbrechen' }).click()

  await addDrawing(page, await paint(page, SHIRT, template.data, 'image/jpeg'), 'Mein Shirt', 'image/jpeg')
  await expect.poll(async () => (await worn(page)).some((id) => id.startsWith('own/'))).toBe(true)
  // The first avatar is shape 3, so this is a fitted copy.
  expect(close(await pixel(page, 200, 300))).toBe(true)
  // Paper and template lines are gone: what is left is as big as the painted area.
  expect(await bounds(page)).toEqual({ top: 200, bottom: 370 })

  for (let n = 1; n <= 6; n++) {
    await page.getByRole('button', { name: 'Avatar ändern' }).click()
    await page.getByRole('radio', { name: `Figur ${n}` }).check()
    await page.getByRole('button', { name: 'Weiter', exact: true }).click()
    await expect(avatar(page)).toHaveAttribute('data-ready', 'true')
    expect(close(await pixel(page, 200, 300))).toBe(true)
    await page.getByRole('button', { name: 'Umdrehen' }).click()
    await expect(avatar(page)).toHaveAttribute('data-view', 'back')
    await expect(avatar(page)).toHaveAttribute('data-ready', 'true')
    expect(close(await pixel(page, 200, 300))).toBe(true)
    await page.getByRole('button', { name: 'Umdrehen' }).click()
  }
})

test('renames and deletes a drawing; looks that used it still open', async ({ page }) => {
  await startBlank(page)
  await addDrawing(page, await paint(page, SHIRT), 'Blitz', 'image/png')
  await slot(page, 'Hose').click()
  await item(page, 'Shorts').click()
  await saveAs(page, 'Selbst gemacht', 'Party')
  await reload(page)
  await expect.poll(async () => (await worn(page)).some((id) => id.startsWith('own/'))).toBe(true)

  await page.getByRole('button', { name: 'Umbenennen' }).click()
  await page.getByLabel('Name').fill('Donner')
  await page.getByRole('button', { name: 'Änderungen speichern' }).click()
  await expect(item(page, 'Donner')).toBeVisible()
  await expect(item(page, 'Blitz')).toHaveCount(0)

  await page.getByRole('button', { name: 'Löschen' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Löschen' }).click()
  await expect(item(page, 'Donner')).toHaveCount(0)

  await page.goto('./#/looks')
  await page.getByRole('button', { name: 'Öffnen' }).click()
  await expect.poll(() => worn(page)).toContain('bottom-shorts')
  expect((await worn(page)).some((id) => id.startsWith('own/'))).toBe(false)
})

test('refuses files that are not safe pictures and says why', async ({ page }) => {
  await startBlank(page)
  await page.getByRole('button', { name: 'Selbst zeichnen' }).click()
  const pick = (buffer: Buffer) => page.getByLabel('Bild auswählen').setInputFiles({ name: 'bild.png', mimeType: 'image/png', buffer })
  const says = (words: string) => expect(page.getByRole('dialog').getByRole('status')).toContainText(words)

  await pick(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'))
  await says('PNG, JPEG oder WebP')
  await pick(Buffer.concat([await paint(page, SHIRT), Buffer.alloc(10 * 1024 * 1024)]))
  await says('höchstens 10 MB')
  await pick((await paint(page, SHIRT)).subarray(0, 40))
  await says('lässt sich nicht öffnen')
  await pick(await paint(page, 'colour #ffffff; rect 0 0 800 1720'))
  await says('ist nichts zu sehen')
  await expect(page.getByRole('button', { name: 'Anziehen' })).toHaveCount(0)
})

test('keeps only the redrawn picture, without hidden data', async ({ page }) => {
  await startBlank(page)
  const jpeg = await paint(page, `colour #ffffff; rect 0 0 800 1720; ${SHIRT}`, undefined, 'image/jpeg')
  // A comment block, the way cameras add details.
  const secret = Buffer.from('GPS 48.1 11.5')
  const marker = Buffer.from([0xff, 0xfe, 0, secret.length + 2])
  await addDrawing(page, Buffer.concat([jpeg.subarray(0, 2), marker, secret, jpeg.subarray(2)]), 'Foto', 'image/jpeg')
  const stored = await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve) => {
      const open = indexedDB.open('styleomatic')
      open.onsuccess = () => resolve(open.result)
    })
    const all = await new Promise<{ image: Blob }[]>((resolve) => {
      const get = db.transaction('drawings').objectStore('drawings').getAll()
      get.onsuccess = () => resolve(get.result)
    })
    db.close()
    return Promise.all(all.map(async (d) => ({ type: d.image.type, text: await d.image.text() })))
  })
  expect(stored).toHaveLength(1)
  expect(stored[0]!.type).toBe('image/png')
  expect(stored[0]!.text).toContain('PNG')
  expect(stored[0]!.text).not.toContain('GPS')
})
