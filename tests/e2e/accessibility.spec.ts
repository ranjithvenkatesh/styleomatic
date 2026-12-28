import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { addDrawing, avatar, expect, openSave, paint, saveAs, setUpAvatar, slot, test } from './fixtures.ts'

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']

async function check(page: Page, where: string) {
  const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze()
  expect.soft(violations.map((v) => `${where}: ${v.id} ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`)).toEqual([])
}

test('every screen passes the automatic WCAG 2.2 AA check', async ({ page }) => {
  test.slow()
  await page.goto('./')
  await expect(avatar(page)).toHaveAttribute('data-ready', 'true')
  await check(page, 'avatar')
  await setUpAvatar(page)
  await check(page, 'start')
  await page.getByRole('button', { name: /Regentag/ }).click()
  await expect(avatar(page)).toHaveAttribute('data-ready', 'true')
  await check(page, 'editor')
  await slot(page, 'Oberteil').click()
  await page.getByRole('button', { name: 'Selbst zeichnen' }).click()
  await check(page, 'drawing dialog')
  await page.getByRole('button', { name: 'Abbrechen' }).click()
  await addDrawing(page, await paint(page, 'colour #2f9e8f; rect 270 420 260 340'), 'Meins')
  await check(page, 'editor with own drawing')
  await page.getByRole('button', { name: 'Filter' }).click()
  await check(page, 'filter')
  await page.getByRole('button', { name: 'Schließen' }).click()
  await page.getByRole('button', { name: 'Speichern' }).click()
  await check(page, 'install dialog')
  await page.getByRole('button', { name: 'Später, erst speichern' }).click()
  await check(page, 'save dialog')
  await page.getByRole('button', { name: 'Abbrechen' }).click()
  await saveAs(page, 'Eins', 'Schule')
  await openSave(page)
  await page.getByRole('button', { name: 'Als neuen Look speichern' }).click()
  await page.getByRole('button', { name: 'Look ansehen' }).click()
  await page.getByRole('radio', { name: 'Park' }).check()
  await check(page, 'preview')
  await page.goto('./#/looks')
  await check(page, 'looks')
  for (const box of await page.getByRole('checkbox').all()) await box.check()
  await page.getByRole('button', { name: 'Zwei Looks vergleichen' }).click()
  await check(page, 'compare')
  await page.goto('./#/settings')
  await check(page, 'settings')
})

test('everything to tap in the editor is at least 44 pixels', async ({ page }) => {
  await setUpAvatar(page)
  await page.getByRole('button', { name: /Regentag/ }).click()
  const small = await page.locator('button:visible, a:visible, label:visible').evaluateAll((all) =>
    all.flatMap((e) => {
      const { width, height } = e.getBoundingClientRect()
      return width < 44 || height < 44 ? [`${e.textContent || e.getAttribute('aria-label')}: ${width} x ${height}`] : []
    }),
  )
  expect(small).toEqual([])
})
