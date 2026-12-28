import { addDrawing, avatar, downloaded, expect, item, openSave, paint, reload, saveAs, setUpAvatar, startBlank, test } from './fixtures.ts'

const load = (page: import('@playwright/test').Page, buffer: Buffer) =>
  page.getByLabel('Sicherung laden').setInputFiles({ name: 'sicherung.zip', mimeType: 'application/zip', buffer })

test('moves everything to a new phone with one zip', async ({ page, browser, baseURL }) => {
  await startBlank(page)
  await addDrawing(page, await paint(page, 'colour #d04a8a; rect 270 420 260 340'), 'Pinkes Top')
  await saveAs(page, 'Mein Bester', 'Party')
  await page.goto('./#/settings')
  await expect(page.getByText('Noch keine Sicherung.')).toBeVisible()
  const { name, data } = await downloaded(page, 'Sicherung herunterladen')
  expect(name).toMatch(/^Styleomatic-Sicherung-\d{4}-\d\d-\d\d\.zip$/)
  await expect(page.getByText(/Letzte Sicherung: \d/)).toBeVisible()

  const phone = await browser.newContext({ baseURL: baseURL! })
  const next = await phone.newPage()
  await next.goto('./')
  await next.getByRole('button', { name: 'Ich habe schon eine Sicherung' }).click()
  await load(next, data)
  await expect(next.getByRole('dialog')).toContainText('1 Look und 1 Zeichnung')
  await next.getByRole('button', { name: 'Ersetzen' }).click()
  await expect(next.getByRole('listitem', { name: 'Look „Mein Bester“' })).toContainText('Party')
  await next.getByRole('button', { name: 'Öffnen' }).click()
  await expect(avatar(next)).toHaveAttribute('data-shape', 'c')
  await expect(avatar(next).locator('[data-layer^="own/"] image')).toHaveCount(1)
  await phone.close()
})

test('refuses damaged and foreign files and changes nothing', async ({ page }) => {
  await startBlank(page)
  await item(page, 'Poloshirt').click()
  await saveAs(page, 'Bleibt', 'Schule')
  await page.goto('./#/settings')
  const { data } = await downloaded(page, 'Sicherung herunterladen')
  await load(page, data.subarray(0, data.length - 40))
  await expect(page.getByRole('alert')).toContainText('beschädigt')
  await load(page, Buffer.from('kein zip'))
  await expect(page.getByRole('alert')).toContainText('Es wurde nichts geändert')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  // Saying no at the question also changes nothing.
  await load(page, data)
  await page.getByRole('button', { name: 'Abbrechen' }).click()
  await page.goto('./#/looks')
  await expect(page.getByRole('listitem', { name: 'Look „Bleibt“' })).toBeVisible()
})

test('deletes everything of this app and nothing of another app', async ({ page }) => {
  await page.goto('./')
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const open = indexedDB.open('other-app', 1)
        open.onsuccess = () => {
          open.result.close()
          resolve()
        }
      }),
  )
  await startBlank(page)
  await saveAs(page, 'Weg damit', 'Schule')
  await page.goto('./#/settings')
  await page.getByRole('button', { name: 'Alles löschen' }).click()
  await page.getByRole('button', { name: 'Ja, alles löschen' }).click()
  await expect(page.getByRole('heading', { name: 'Dein Avatar' })).toBeVisible()
  await expect(page.getByRole('status')).toHaveText('Alles ist gelöscht.')
  expect(await page.evaluate(async () => (await indexedDB.databases()).map((d) => d.name).sort())).toEqual(['other-app', 'styleomatic'])

  // The app is ready for a fresh start.
  await setUpAvatar(page)
  await reload(page)
  await expect(page.getByRole('button', { name: /Meine Looks/ })).toHaveCount(0)
})

test('legal pages are two taps away', async ({ page }) => {
  await setUpAvatar(page)
  await page.getByRole('button', { name: 'Einstellungen' }).click()
  await expect(page.getByRole('link', { name: 'Impressum' })).toHaveAttribute('href', '/styleomatic/legal/impressum')
  await expect(page.getByRole('link', { name: 'Datenschutz' })).toHaveAttribute('href', '/styleomatic/legal/datenschutz')
})

test('suggests installing once, before the first save', async ({ page }) => {
  await startBlank(page)
  await page.getByRole('button', { name: 'Speichern' }).click()
  const hint = page.getByRole('dialog', { name: 'Erst die App installieren?' })
  await expect(hint).toBeVisible()
  await expect(hint.getByRole('listitem')).not.toHaveCount(0)
  await hint.getByRole('button', { name: 'Später, erst speichern' }).click()
  await page.getByRole('button', { name: 'Abbrechen' }).click()
  await openSave(page)
  await expect(hint).toHaveCount(0)
  await expect(page.getByRole('dialog', { name: 'Look speichern' })).toBeVisible()
})
