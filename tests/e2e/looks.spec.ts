import { avatar, expect, item, reload, saveAs, setUpAvatar, slot, startBlank, test, worn } from './fixtures.ts'

test('checks out a look full screen, front and back, on a background', async ({ page }) => {
  await setUpAvatar(page)
  await page.getByRole('button', { name: /Lieblingsbuch/ }).click()
  await page.getByRole('button', { name: 'Look ansehen' }).click()

  await expect(page.getByRole('navigation')).toHaveCount(0)
  await expect(page.getByRole('list', { name: /Auswahl/ })).toHaveCount(0)
  await expect(avatar(page)).toHaveAttribute('data-view', 'front')
  await page.getByRole('button', { name: 'Umdrehen' }).click()
  await expect(page.getByRole('img', { name: 'Dein Avatar von hinten' })).toBeVisible()

  await page.getByRole('radio', { name: 'Park' }).check()
  await expect(page.locator('img.background')).toHaveJSProperty('complete', true)
  expect(await page.locator('img.background').evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0)

  await page.getByRole('button', { name: 'Weiter mixen' }).click()
  await expect(slot(page, 'Oberteil')).toBeVisible()
})

test('shows a style note that can be turned off for good', async ({ page }) => {
  await setUpAvatar(page)
  await page.getByRole('button', { name: /Regentag/ }).click()
  await page.getByRole('button', { name: 'Look ansehen' }).click()
  await expect(page.getByTestId('style-note')).toContainText('taucht mehrmals auf')
  await page.getByRole('button', { name: 'Stilnotiz ausblenden' }).click()
  await expect(page.getByTestId('style-note')).toHaveCount(0)
  await reload(page)
  await expect(page.getByRole('button', { name: 'Stilnotiz zeigen' })).toBeVisible()
  await expect(page.getByTestId('style-note')).toHaveCount(0)
})

test('saves, reopens, updates, renames, copies and deletes looks', async ({ page }) => {
  await startBlank(page)
  await item(page, 'Poloshirt').click()
  await saveAs(page, 'Erster Schultag', 'Schule')

  await page.goto('./#/looks')
  await reload(page)
  const look = (name: string) => page.getByRole('listitem', { name: `Look „${name}“`, exact: true })
  await expect(look('Erster Schultag')).toContainText('Schule')
  await expect(page.getByRole('button', { name: /teilen|share/i })).toHaveCount(0)

  await look('Erster Schultag').getByRole('button', { name: 'Öffnen' }).click()
  await expect.poll(() => worn(page)).toContain('top-polo')
  await page.getByRole('button', { name: 'Weiter mixen' }).click()
  await item(page, 'Kurta').click()
  await page.getByRole('button', { name: 'Speichern' }).click()
  await page.getByRole('button', { name: 'Änderungen speichern' }).click()
  await expect(page.getByRole('status')).toContainText('ist gespeichert')

  await page.goto('./#/looks')
  await expect(page.getByRole('listitem')).toHaveCount(1)
  await expect(look('Erster Schultag').locator('[data-layer="top-kurta"]')).not.toHaveCount(0)

  await look('Erster Schultag').getByRole('button', { name: 'Umbenennen' }).click()
  await page.getByLabel('Name').fill('Opas Geburtstag')
  await page.getByRole('radio', { name: 'Familie' }).check()
  await page.getByRole('button', { name: 'Änderungen speichern' }).click()
  await expect(look('Opas Geburtstag')).toContainText('Familie')

  await look('Opas Geburtstag').getByRole('button', { name: 'Kopieren' }).click()
  await expect(page.getByRole('listitem')).toHaveCount(2)
  await look('Opas Geburtstag').getByRole('button', { name: 'Löschen' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Löschen' }).click()
  await expect(page.getByRole('listitem')).toHaveCount(1)
  await reload(page)
  await expect(look('Opas Geburtstag (Kopie)')).toBeVisible()
})

test('keeps an unsaved look when the app is closed', async ({ page }) => {
  await startBlank(page)
  await item(page, 'Hoodie').click()
  await expect.poll(() => worn(page)).toContain('top-hoodie')
  await page.goto('about:blank')
  await page.goto('./')
  await page.getByRole('button', { name: /Weiterstylen/ }).click()
  await expect.poll(() => worn(page)).toContain('top-hoodie')
  await expect(page.getByRole('button', { name: 'Rückgängig' })).toBeDisabled()
})

test('compares two saved looks side by side, front and back', async ({ page }) => {
  await setUpAvatar(page)
  await page.getByRole('button', { name: /Regentag/ }).click()
  await saveAs(page, 'Nass', 'Freizeit')
  await page.getByRole('button', { name: 'Neuer Look' }).click()
  await page.getByRole('button', { name: /Sommer im Park/ }).click()
  await saveAs(page, 'Heiß', 'Party')

  await page.goto('./#/looks')
  await expect(page.getByRole('button', { name: 'Zwei Looks vergleichen' })).toBeDisabled()
  await page.getByRole('checkbox', { name: '„Nass“ vergleichen' }).check()
  await page.getByRole('checkbox', { name: '„Heiß“ vergleichen' }).check()
  await page.getByRole('button', { name: 'Zwei Looks vergleichen' }).click()

  const left = page.getByRole('region', { name: 'Nass' })
  const right = page.getByRole('region', { name: 'Heiß' })
  const [a, b] = [(await left.boundingBox())!, (await right.boundingBox())!]
  expect(a.y).toBe(b.y)
  expect(b.x + b.width).toBeLessThanOrEqual(page.viewportSize()!.width)

  await page.getByRole('button', { name: 'Beide umdrehen' }).click()
  for (const side of [left, right]) await expect(side.getByRole('img', { name: 'Dein Avatar von hinten' })).toBeVisible()

  await page.getByRole('button', { name: 'Diesen nehmen: „Heiß“' }).click()
  await expect.poll(() => worn(page)).toContain('top-polo')
})
