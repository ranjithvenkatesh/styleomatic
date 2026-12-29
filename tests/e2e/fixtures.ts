import { readFileSync } from 'node:fs'
import { expect, test as base, type Page } from '@playwright/test'

/** Every test fails if the app contacts another server, sends anything, or logs an error. */
export const test = base.extend<{ watched: void; maySend: string[] }>({
  /** Paths a test may send data to. Only the feedback and account tests need them. Refused requests are allowed there. */
  maySend: [[], { option: true }],
  watched: [
    async ({ page, baseURL, maySend }, use) => {
      const problems: string[] = []
      const own = new URL(baseURL!)
      page.on('request', (r) => {
        const url = new URL(r.url())
        if (url.protocol === 'data:' || url.protocol === 'blob:') return
        if (url.origin !== own.origin || !url.pathname.startsWith(own.pathname)) problems.push(`Foreign address: ${r.url()}`)
        if (r.method() !== 'GET' && !maySend.includes(url.pathname)) problems.push(`Sent data: ${r.method()} ${r.url()}`)
      })
      page.on('pageerror', (e) => problems.push(`Error: ${e.message}`))
      page.on('console', (m) => {
        if (m.type() !== 'error' || m.text().includes('ERR_INTERNET_DISCONNECTED')) return
        // Playwright's trace recorder tries to read pictures again and is blocked. A blob: address never leaves the browser.
        if (m.text().startsWith("Connecting to 'blob:")) return
        if (maySend.some((path) => m.location().url.endsWith(path))) return
        problems.push(`Console: ${m.text()}`)
      })
      await use()
      expect(problems).toEqual([])
    },
    { auto: true },
  ],
})

export { expect }

/** First visit: choose an avatar, then arrive at "Look starten". */
export async function setUpAvatar(page: Page, shape = 'Figur 3') {
  await page.goto('./')
  await page.getByRole('radio', { name: shape }).check()
  await page.getByRole('radio', { name: 'Mokka' }).check()
  await page.getByRole('radio', { name: 'Sommersprossen' }).check()
  await page.getByRole('button', { name: 'Weiter', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Look starten' })).toBeVisible()
}

export async function startBlank(page: Page) {
  await setUpAvatar(page)
  await page.getByRole('button', { name: 'Leer anfangen' }).click()
  await expect(avatar(page)).toHaveAttribute('data-ready', 'true')
}

export const avatar = (page: Page) => page.getByRole('img', { name: /Dein Avatar von/ })
export const slot = (page: Page, name: string) => page.getByRole('navigation', { name: 'Bereiche' }).getByRole('button', { name })
export const item = (page: Page, name: string) => page.getByRole('list', { name: /Auswahl/ }).getByRole('button', { name, exact: true })

/** The items on the avatar, bottom to top. */
export async function worn(page: Page) {
  await expect(avatar(page)).toHaveAttribute('data-ready', 'true')
  const all = await avatar(page).locator('[data-layer]').evaluateAll((els) => els.map((e) => (e as SVGElement).dataset.layer!))
  return [...new Set(all.filter((id) => id !== 'avatar'))]
}

/** Before the very first save the app suggests installing. */
export async function openSave(page: Page) {
  await page.getByRole('button', { name: 'Speichern' }).click()
  const later = page.getByRole('button', { name: 'Später, erst speichern' })
  await expect(later.or(page.getByRole('dialog', { name: 'Look speichern' }))).toBeVisible()
  if (await later.isVisible()) await later.click()
}

export async function saveAs(page: Page, name: string, occasion: string) {
  await openSave(page)
  const dialog = page.getByRole('dialog', { name: 'Look speichern' })
  await dialog.getByLabel('Name').fill(name)
  await dialog.getByRole('radio', { name: occasion }).check()
  await dialog.getByRole('button', { name: 'Speichern', exact: true }).click()
  await expect(page.getByRole('status')).toHaveText(`„${name}“ ist gespeichert.`)
}

/** Reload once everything is stored. A write that is still running would be lost, which no person is quick enough to cause. */
export async function reload(page: Page) {
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('styleomatic')
        open.onerror = reject
        open.onsuccess = () => {
          // The browser runs this only after all earlier writes.
          const tx = open.result.transaction([...open.result.objectStoreNames], 'readwrite')
          tx.objectStore('settings').count()
          tx.oncomplete = () => {
            open.result.close()
            resolve()
          }
        }
      }),
  )
  await page.reload()
}

/** A picture made with canvas commands, optionally painted on top of another one. */
export async function paint(page: Page, commands: string, on?: Buffer, type = 'image/png'): Promise<Buffer> {
  const url = await page.evaluate(
    async ([code, under, mime]) => {
      const canvas = Object.assign(document.createElement('canvas'), { width: 800, height: 1720 })
      const ctx = canvas.getContext('2d')!
      if (under) {
        const image = new Image()
        image.src = under
        await image.decode()
        ctx.drawImage(image, 0, 0)
      }
      for (const line of code!.split(';')) {
        const [name, ...args] = line.trim().split(' ')
        if (name === 'colour') ctx.fillStyle = args[0]!
        if (name === 'rect') ctx.fillRect(...(args.map(Number) as [number, number, number, number]))
      }
      return canvas.toDataURL(mime)
    },
    [commands, on && `data:image/png;base64,${on.toString('base64')}`, type],
  )
  return Buffer.from(url.split(',')[1]!, 'base64')
}

export async function downloaded(page: Page, button: string): Promise<{ name: string; data: Buffer }> {
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: button }).click()])
  return { name: download.suggestedFilename(), data: readFileSync(await download.path()) }
}

export async function addDrawing(page: Page, data: Buffer, name: string, mimeType = 'image/png') {
  await page.getByRole('button', { name: 'Selbst zeichnen' }).click()
  await page.getByLabel('Bild auswählen').setInputFiles({ name: 'bild.png', mimeType, buffer: data })
  await page.getByLabel('Name').fill(name)
  await page.getByRole('button', { name: 'Anziehen' }).click()
  await expect(item(page, name)).toHaveAttribute('aria-pressed', 'true')
}

/** The editor fetches the remaining items quietly. Wait for that to finish. */
export async function allItemsLoaded(page: Page) {
  const loaded = () => performance.getEntriesByType('resource').filter((r) => r.name.includes('/catalogue/items/')).length
  await expect.poll(() => page.evaluate(loaded)).toBe(53)
}
