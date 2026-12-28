import { avatar, expect, reload, setUpAvatar, test } from './fixtures.ts'

test('sets up an avatar without signing up, and changes it later', async ({ page }) => {
  await page.goto('./')
  await expect(page.getByRole('heading', { name: 'Dein Avatar' })).toBeVisible()
  await expect(page.getByRole('group', { name: 'Figur' }).getByRole('radio')).toHaveCount(6)
  await setUpAvatar(page, 'Figur 5')

  await reload(page)
  await page.getByRole('button', { name: 'Leer anfangen' }).click()
  await expect(avatar(page)).toHaveAttribute('data-shape', 'e')

  await page.getByRole('button', { name: 'Avatar ändern' }).click()
  await expect(page.getByRole('radio', { name: 'Figur 5' })).toBeChecked()
  await expect(page.getByRole('radio', { name: 'Mokka' })).toBeChecked()
  await page.getByRole('radio', { name: 'Figur 2' }).check()
  await page.getByRole('button', { name: 'Weiter', exact: true }).click()
  await expect(avatar(page)).toHaveAttribute('data-shape', 'b')
})

test('suggests body shapes at random on first visits', async ({ browser, baseURL }) => {
  const seen = new Set<string>()
  for (let n = 0; n < 12 && seen.size < 2; n++) {
    const context = await browser.newContext({ baseURL: baseURL! })
    const page = await context.newPage()
    await page.goto('./')
    seen.add((await avatar(page).getAttribute('data-shape'))!)
    await context.close()
  }
  expect(seen.size).toBeGreaterThan(1)
})

test('offers another try when the first load fails', async ({ page }) => {
  await page.route('**/catalogue.json', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }), { times: 1 })
  await page.goto('./')
  await expect(page.getByText('Das hat nicht geklappt.')).toBeVisible()
  await page.getByRole('button', { name: 'Noch einmal versuchen' }).click()
  await expect(page.getByRole('heading', { name: 'Dein Avatar' })).toBeVisible()
})
