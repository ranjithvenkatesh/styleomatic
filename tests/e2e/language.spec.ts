import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { expect, setUpAvatar, test } from './fixtures.ts'

const html = (page: Page) => page.locator('html')

/** Everything a person can see or hear on the page. */
const words = (page: Page) =>
  page.evaluate(() =>
    [document.body.innerText, ...[...document.querySelectorAll('[aria-label], [title]')].flatMap((e) => [e.getAttribute('aria-label'), e.getAttribute('title')])].join('\n'),
  )

test.describe('on an English phone', () => {
  test.use({ locale: 'en-GB' })

  test('every screen is in English and passes the WCAG check', async ({ page }) => {
    test.slow()
    const check = async (where: string) => {
      // "Deutsch" is the button for the other language.
      const german = (await words(page)).match(/[^\n]*([äöüß„]|\b(und|der|die|das|dein|nicht|ein|eine|mit|Schal|Oberteil|Schuhe)\b)[^\n]*/gi)
      expect.soft(german, where).toBeNull()
      const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()
      expect.soft(violations.map((v) => `${where}: ${v.id}`)).toEqual([])
      const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
      expect.soft(wide, `${where} fits the screen`).toBeLessThanOrEqual(0)
    }
    const press = (name: string | RegExp) => page.getByRole('button', { name }).click()

    await page.goto('./')
    await expect(page.getByRole('heading', { name: 'Your avatar' })).toBeVisible()
    await expect(html(page)).toHaveAttribute('lang', 'en')
    await check('avatar')
    await press('Continue')
    await check('start')
    await press(/Rainy day/)
    await expect(page.getByRole('img', { name: 'Your avatar from the front' })).toHaveAttribute('data-ready', 'true')
    for (const slot of ['Hair', 'Scarf', 'Accessories', 'Trousers & skirt', 'Socks', 'Shoes', 'Top']) {
      await page.getByRole('navigation', { name: 'Categories' }).getByRole('button', { name: slot }).click()
      await check(`editor, ${slot}`)
    }
    await press('Draw your own')
    await check('drawing')
    await press('Cancel')
    await press('Filter')
    await check('filter')
    await press('Close')
    await press('Save')
    await check('install')
    await press('Later, save first')
    await check('save')
    await page.getByRole('dialog').getByRole('button', { name: 'Save', exact: true }).click()
    await expect(page.getByRole('status')).toHaveText('“Look 1” is saved.')
    await press('View look')
    await expect(page.getByRole('radio', { name: 'Bedroom' })).toBeVisible()
    await check('preview')
    await page.goto('./#/looks')
    await press('Copy')
    await expect(page.getByText('Look 1 (copy)')).toBeVisible()
    await check('looks')
    for (const box of await page.getByRole('checkbox').all()) await box.check()
    await press('Compare two looks')
    await check('compare')
    await page.goto('./#/settings')
    await check('settings')
  })
})

test.describe('on a French phone', () => {
  test.use({ locale: 'fr-FR' })
  test('starts in German', async ({ page }) => {
    await page.goto('./')
    await expect(page.getByRole('heading', { name: 'Dein Avatar' })).toBeVisible()
  })
})

test('switches on the first screen, keeps the avatar and remembers the language', async ({ page }) => {
  await page.goto('./')
  await expect(html(page)).toHaveAttribute('lang', 'de')
  await page.getByRole('radio', { name: 'Figur 4' }).check()
  await page.getByRole('group', { name: 'Sprache' }).getByRole('radio', { name: 'English' }).check()
  await expect(page.getByRole('heading', { name: 'Your avatar' })).toBeVisible()
  await expect(page.getByRole('radio', { name: 'Shape 4' })).toBeChecked()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Your avatar' })).toBeVisible()
})

test('switches in the settings and keeps the look and undo', async ({ page }) => {
  await setUpAvatar(page)
  await page.getByRole('button', { name: 'Leer anfangen' }).click()
  await page.getByRole('list', { name: /Auswahl/ }).getByRole('button', { name: 'Strickjacke' }).click()
  await page.goto('./#/settings')
  await page.getByRole('radio', { name: 'English' }).check()
  await expect(page.getByRole('heading', { name: 'Your data' })).toBeVisible()
  await page.goto('./#/edit')
  await expect(page.getByRole('button', { name: 'Cardigan' })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByRole('button', { name: 'Cardigan' })).toHaveAttribute('aria-pressed', 'false')
})

test('deleting everything also forgets the language', async ({ page }) => {
  await setUpAvatar(page)
  await page.goto('./#/settings')
  await page.getByRole('radio', { name: 'English' }).check()
  await page.getByRole('button', { name: 'Delete everything' }).click()
  await page.getByRole('button', { name: 'Yes, delete everything' }).click()
  await expect(page.getByRole('status')).toHaveText('Everything is deleted.')
  expect(await page.evaluate(() => localStorage.length)).toBe(0)
})

test('shows neither an imprint nor a privacy page', async ({ page }) => {
  await page.goto('./')
  await expect(page.getByRole('heading', { name: 'Dein Avatar' })).toBeVisible()
  await expect(page.getByRole('link')).toHaveCount(0)
  await setUpAvatar(page)
  await expect(page.getByRole('link')).toHaveCount(0)
  await page.goto('./#/settings')
  await expect(page.getByRole('heading', { name: 'Einstellungen' })).toBeVisible()
  await expect(page.getByRole('link')).toHaveCount(0)
})
