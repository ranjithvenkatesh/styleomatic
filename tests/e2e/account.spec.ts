import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import AxeBuilder from '@axe-core/playwright'
import type { BrowserContext, Page } from '@playwright/test'
import { createHandler } from '../../accounts/handler.ts'
import { openStore, type Store } from '../../accounts/store.ts'
import { addDrawing, avatar, expect, paint, saveAs, setUpAvatar, slot, startBlank, test } from './fixtures.ts'

const base = '/styleomatic/account/'

// Requests that pass through the service worker cannot be answered by a test.
test.use({ maySend: ['', 'email-link', 'link', 'link/use', 'session', 'sync'].map((path) => base + path), serviceWorkers: 'block' })

/** The real account service, with a database in memory and emails kept in a list. */
let store: Store
let server: Server
let links: { token: string; reset: boolean }[]

test.beforeEach(async () => {
  links = []
  store = openStore(':memory:')
  server = createServer(createHandler({ store, sendMail: async (_, link) => void links.push(link), log: () => {}, mailsPerDay: 100 }))
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))
})
test.afterEach(() => {
  server.close()
  store.close()
})

/** Does what nginx does on the server. */
async function connect(context: BrowserContext) {
  let cookie = ''
  await context.route(`**${base}**`, async (route) => {
    const request = route.request()
    const response = await fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}/${request.url().split(base)[1]}`, {
      method: request.method(),
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      ...(request.method() === 'POST' && { body: request.postData()! }),
    })
    cookie = response.headers.get('set-cookie')?.split(';')[0] ?? cookie
    await route.fulfill({ status: response.status, contentType: 'application/json', body: await response.text() })
  })
}

const PASSWORD = 'ein langes Passwort'

/** Ask for an email, then open the link in it. */
async function openLink(page: Page) {
  await page.getByLabel('E-Mail').fill('zoe@example.com')
  await page.getByRole('button', { name: 'Link schicken' }).click()
  await expect(page.getByRole('dialog', { name: 'Schau in deine E-Mails' })).toContainText('zoe@example.com')
  await page.goto(`./#/link/${links.at(-1)!.token}`)
  await expect(page.getByLabel('E-Mail')).toHaveValue('zoe@example.com')
}

async function register(page: Page) {
  await page.goto('./#/settings')
  await page.getByRole('button', { name: 'Konto anlegen' }).click()
  await openLink(page)
  await page.getByLabel('Passwort').fill(PASSWORD)
  await page.getByRole('button', { name: 'Konto anlegen' }).click()
  await expect(page.getByRole('status')).toContainText('Du bist angemeldet.')
  await page.goto('./#/settings')
  await expect(page.getByText('Alles ist im Konto gespeichert.')).toBeVisible()
}

async function signIn(page: Page, password = PASSWORD) {
  const dialog = page.getByRole('dialog', { name: 'Anmelden' })
  await dialog.getByLabel('E-Mail').fill('zoe@example.com')
  await dialog.getByLabel('Passwort').fill(password)
  await dialog.getByRole('button', { name: 'Anmelden' }).click()
}

test('signing up says that people under 16 need a parent to agree', async ({ page, context }) => {
  await connect(context)
  await page.goto('./#/settings')
  await page.getByRole('button', { name: 'Konto anlegen' }).click()
  const dialog = page.getByRole('dialog', { name: 'Konto anlegen' })
  await expect(dialog.getByText('Bist du unter 16? Dann brauchst du die Zustimmung eines Elternteils')).toBeVisible()
  await expect(dialog.getByRole('button', { name: 'Link schicken' })).toHaveAccessibleDescription(/unter 16/)
  expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()).violations).toEqual([])
  // The link can be opened on another device, so the page behind it says so too.
  await openLink(page)
  await expect(page.getByText('Bist du unter 16?')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Konto anlegen' })).toHaveAccessibleDescription(/unter 16/)
  expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()).violations).toEqual([])
  await page.goto('./#/settings')
  await page.getByRole('button', { name: 'English' }).or(page.getByRole('radio', { name: 'English' })).first().click()
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page.getByText('Are you under 16? Then you need a parent’s consent')).toBeVisible()
})

test('a new phone gets every look, drawing and the avatar', async ({ page, context, browser, baseURL }) => {
  await connect(context)
  // Made before there was an account.
  await startBlank(page)
  await slot(page, 'Oberteil').click()
  await addDrawing(page, await paint(page, 'colour #d04a8a; rect 270 420 260 340'), 'Pinkes Top')
  await saveAs(page, 'Mein Bester', 'Party')
  await register(page)
  await expect(page.getByText('Alles liegt auf diesem Gerät und in deinem Konto: 1 Look und 1 Zeichnung.')).toBeVisible()

  const phone = await browser.newContext({ baseURL: baseURL!, locale: 'de-DE', serviceWorkers: 'block' })
  await connect(phone)
  const next = await phone.newPage()
  await next.goto('./')
  await next.getByRole('button', { name: 'Ich habe schon ein Konto' }).click()
  await expect(next.getByText('unter 16')).toHaveCount(0)
  await signIn(next, 'geraten')
  await expect(next.getByRole('alert')).toHaveText('E-Mail-Adresse oder Passwort stimmt nicht.')
  await signIn(next)
  await next.getByRole('button', { name: 'Meine Looks (1)' }).click()
  await next.getByRole('button', { name: 'Öffnen' }).click()
  await expect(avatar(next)).toHaveAttribute('data-shape', 'c')
  await expect(avatar(next).locator('[data-layer^="own/"] image')).toHaveCount(1)

  // And back: a change on the new phone reaches the first one when it is opened again.
  await next.goto('./#/looks')
  await next.getByRole('button', { name: 'Kopieren' }).click()
  await expect(next.getByRole('listitem', { name: /Mein Bester/ })).toHaveCount(2)
  await next.goto('./#/settings')
  await expect(next.getByText('Alles ist im Konto gespeichert.')).toBeVisible()
  await page.reload()
  await page.goto('./#/looks')
  await expect(page.getByRole('listitem', { name: /Mein Bester/ })).toHaveCount(2)
  await phone.close()
})

test('a forgotten password can be replaced, and links work once', async ({ page, context }) => {
  await connect(context)
  await startBlank(page)
  await register(page)
  await page.getByRole('button', { name: 'Abmelden' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Abmelden' }).click()
  await page.getByRole('button', { name: 'Ich habe schon ein Konto' }).click()
  await page.getByRole('button', { name: 'Passwort vergessen?' }).click()
  await openLink(page)
  await expect(page.getByRole('heading', { name: 'Neues Passwort' })).toBeVisible()
  await expect(page.getByText('unter 16')).toHaveCount(0)
  await page.getByLabel('Passwort').fill('noch ein langes Passwort')
  await page.getByRole('button', { name: 'Passwort speichern' }).click()
  await expect(page.getByRole('heading', { name: 'Look starten' })).toBeVisible()
  await page.goto(`./#/link/${links.at(-1)!.token}`)
  await expect(page.getByRole('alert')).toContainText('schon benutzt')
  await page.getByRole('button', { name: 'Zur App' }).click()
  await expect(page.getByRole('heading', { name: 'Look starten' })).toBeVisible()
})

test('a link for another account does not mix two people up', async ({ page, context }) => {
  await connect(context)
  await startBlank(page)
  await register(page)
  await page.goto(`./#/link/${store.newLink('max@example.com').token}`)
  await expect(page.getByText('Auf diesem Gerät ist zoe@example.com angemeldet.')).toBeVisible()
  await expect(page.getByLabel('Passwort')).toHaveCount(0)
})

test('signing out empties the device and keeps the account', async ({ page, context }) => {
  await connect(context)
  await startBlank(page)
  await saveAs(page, 'Bleibt im Konto', 'Schule')
  await register(page)
  await page.getByRole('button', { name: 'Abmelden' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Abmelden' }).click()
  await expect(page.getByRole('status')).toHaveText('Du bist abgemeldet.')
  await setUpAvatar(page)
  await expect(page.getByRole('button', { name: /Meine Looks/ })).toHaveCount(0)
  expect(store.hasAccount('zoe@example.com')).toBe(true)
})

test('deleting everything also deletes the account', async ({ page, context }) => {
  await connect(context)
  await startBlank(page)
  await register(page)
  await page.getByRole('button', { name: 'Alles löschen' }).click()
  await expect(page.getByRole('dialog')).toContainText('auf diesem Gerät und auf dem Server')
  await page.getByRole('button', { name: 'Ja, alles löschen' }).click()
  await expect(page.getByRole('status')).toHaveText('Alles ist gelöscht.')
  expect(store.hasAccount('zoe@example.com')).toBe(false)
})

test('keeps working when the session has ended', async ({ page, context }) => {
  await connect(context)
  await startBlank(page)
  await register(page)
  await context.unrouteAll()
  // A new connection has no cookie.
  await connect(context)
  await page.goto('./#/edit')
  await saveAs(page, 'Wartet', 'Schule')
  await page.goto('./#/start')
  await page.getByRole('complementary', { name: 'Konto' }).getByRole('button', { name: 'Anmelden' }).click()
  await page.getByRole('button', { name: 'Anmelden' }).click()
  await expect(page.getByLabel('E-Mail')).toHaveValue('zoe@example.com')
  await page.getByLabel('Passwort').fill(PASSWORD)
  await page.getByRole('dialog').getByRole('button', { name: 'Anmelden' }).click()
  await expect(page.getByText('Alles ist im Konto gespeichert.')).toBeVisible()
})

test('has no accounts when the service is not there', async ({ page }) => {
  await page.goto('./#/settings')
  await page.waitForLoadState('networkidle')
  await expect(page.getByRole('heading', { name: 'Deine Daten' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Konto' })).toHaveCount(0)
})
