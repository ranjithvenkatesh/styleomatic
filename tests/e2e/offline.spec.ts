import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { extname, join } from 'node:path'
import type { Page } from '@playwright/test'
import { avatar, expect, item, saveAs, setUpAvatar, slot, test, worn } from './fixtures.ts'

const stored = (page: Page) => page.evaluate(() => navigator.serviceWorker.ready.then((r) => r.scope))

test('the whole styling flow works offline after one visit', async ({ page, context }) => {
  await page.goto('./')
  expect(await stored(page)).toBe(new URL('./', page.url()).href)
  await context.setOffline(true)
  await setUpAvatar(page)
  await page.getByRole('button', { name: /Regentag/ }).click()
  await item(page, 'Kurta').click()
  await expect.poll(() => worn(page)).toContain('top-kurta')
  await slot(page, 'Accessoires').click()
  await expect(avatar(page)).toHaveAttribute('data-ready', 'true')
  await saveAs(page, 'Im Flugzeug', 'Freizeit')
  await page.getByRole('button', { name: 'Look ansehen' }).click()
  await page.getByRole('radio', { name: 'Park' }).check()
  await expect.poll(() => page.locator('img.background').evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0)
})

test('can be installed, and only for its own path', async ({ page, request }) => {
  await page.goto('./')
  const base = new URL('./', page.url()).pathname
  const manifest = await (await request.get('manifest.webmanifest')).json()
  expect(manifest).toMatchObject({ id: base, start_url: base, scope: base, display: 'standalone', lang: 'de' })
  for (const icon of manifest.icons) {
    const png = await (await request.get(icon.src)).body()
    expect(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`).toBe(icon.sizes)
  }
  await stored(page)
  const names = await page.evaluate(() => window.caches.keys())
  expect(names.length).toBeGreaterThan(0)
  for (const name of names) expect(name).toMatch(/^styleomatic-/)
})

/** Serves the build, and can pretend that a new version was released. */
async function releaseServer(base: string) {
  const TYPES: Record<string, string> = {
    '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png',
  }
  let release = 1
  const server = createServer((req, res) => {
    const name = new URL(req.url!, 'http://x').pathname.slice(base.length) || 'index.html'
    try {
      const body = readFileSync(join('dist', name))
      res.setHeader('Content-Type', TYPES[extname(name)] ?? 'application/octet-stream')
      res.end(name === 'sw.js' ? `${body}\n// release ${release}` : body)
    } catch {
      res.writeHead(404).end()
    }
  })
  await new Promise<void>((resolve) => server.listen(0, 'localhost', resolve))
  return {
    url: `http://localhost:${(server.address() as AddressInfo).port}${base}`,
    release: () => void release++,
    close: () => {
      server.closeAllConnections()
      server.close()
    },
  }
}

test('a new version waits until it is accepted and never interrupts a look', async ({ browser, baseURL }) => {
  const server = await releaseServer(new URL(baseURL!).pathname)
  const context = await browser.newContext({ baseURL: server.url })
  const page = await context.newPage()
  try {
    await setUpAvatar(page)
    await stored(page)
    await page.reload()
    await page.getByRole('button', { name: 'Leer anfangen' }).click()
    await item(page, 'Hoodie').click()

    server.release()
    const waiting = () =>
      page.evaluate(async () => {
        const registration = (await navigator.serviceWorker.getRegistration())!
        await registration.update()
        return Boolean(registration.waiting)
      })
    await expect.poll(waiting).toBe(true)
    const message = page.getByRole('complementary', { name: 'Neue Version' })
    await expect(message).toHaveCount(0)

    await page.getByRole('button', { name: 'Neuer Look' }).click()
    await expect(message).toBeVisible()
    await Promise.all([page.waitForEvent('load'), message.getByRole('button', { name: 'Jetzt aktualisieren' }).click()])
    await expect(message).toHaveCount(0)
    await page.getByRole('button', { name: /Weiterstylen/ }).click()
    await expect.poll(() => worn(page)).toContain('top-hoodie')
  } finally {
    await context.close()
    server.close()
  }
})
