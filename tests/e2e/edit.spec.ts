import { allItemsLoaded, avatar, expect, item, slot, startBlank, setUpAvatar, test, worn } from './fixtures.ts'

test('changes all seven slots and empties them again, except hair', async ({ page }) => {
  await startBlank(page)
  const picks = [
    ['Haare', 'Afro', 'hair-afro'],
    ['Schal', 'Bandana', 'shawl-bandana'],
    ['Accessoires', 'Rucksack', 'acc-backpack'],
    ['Oberteil', 'Hoodie', 'top-hoodie'],
    ['Hose & Rock', 'Cargohose', 'bottom-cargo'],
    ['Socken', 'Kniestrümpfe', 'socks-knee-high'],
    ['Schuhe', 'Sandalen', 'shoes-sandals'],
  ] as const
  for (const [name, label, id] of picks) {
    await slot(page, name).click()
    await item(page, label).click()
    await expect(item(page, label)).toHaveAttribute('aria-pressed', 'true')
    await expect.poll(() => worn(page)).toContain(id)
  }
  expect(await worn(page)).toHaveLength(7)

  await slot(page, 'Haare').click()
  await expect(item(page, 'Ohne')).toHaveCount(0)
  for (const [name] of picks.slice(1)) {
    await slot(page, name).click()
    await item(page, 'Ohne').click()
  }
  await expect.poll(() => worn(page)).toEqual(['hair-afro'])
})

test('combines a base and an outer layer, and stops at four accessories', async ({ page }) => {
  await startBlank(page)
  for (const name of ['Poloshirt', 'Bomberjacke', 'Kurta']) await item(page, name).click()
  await expect.poll(() => worn(page)).toEqual(expect.arrayContaining(['top-kurta', 'top-bomber']))
  expect(await worn(page)).not.toContain('top-polo')

  await slot(page, 'Accessoires').click()
  for (const name of ['Beanie', 'Sonnenbrille', 'Creolen', 'Gürtel', 'Armbanduhr']) await item(page, name).click()
  await expect(page.getByRole('status')).toContainText('Mehr als vier Accessoires')
  expect((await worn(page)).filter((id) => id.startsWith('acc-'))).toHaveLength(4)

  // A tap selects a worn piece, a second tap takes it off.
  await item(page, 'Beanie').click()
  await item(page, 'Beanie').click()
  await expect(item(page, 'Beanie')).toHaveAttribute('aria-pressed', 'false')
})

test('hides hair under a hijab', async ({ page }) => {
  await startBlank(page)
  await slot(page, 'Schal').click()
  await item(page, 'Hijab').click()
  await expect.poll(() => worn(page)).toEqual(['shawl-hijab'])
  await slot(page, 'Haare').click()
  await expect(page.getByText('Deine Haare sind gerade bedeckt.')).toBeVisible()
})

test('recolours clothes and hair without loading anything', async ({ page }) => {
  await startBlank(page)
  await item(page, 'Hoodie').click()
  await expect.poll(() => worn(page)).toContain('top-hoodie')
  await allItemsLoaded(page)

  const requests: string[] = []
  page.on('request', (r) => requests.push(r.url()))
  const colour = (id: string) => avatar(page).locator(`[data-layer="${id}"]`).last().evaluate((e) => getComputedStyle(e).getPropertyValue('--main'))
  await page.getByRole('radio', { name: 'Orange' }).check()
  await expect.poll(() => colour('top-hoodie')).toBe('#e39a3b')

  await slot(page, 'Haare').click()
  await page.getByRole('radio', { name: 'Blau' }).check()
  await item(page, 'Fade').click()
  await expect(page.getByRole('radio', { name: 'Blau' })).toBeChecked()
  await expect.poll(() => colour('hair-fade')).toBe('#4f74b8')
  expect(requests).toEqual([])
})

test('swipes over the avatar to try the next item', async ({ page }) => {
  await startBlank(page)
  await slot(page, 'Schuhe').click()
  const box = (await page.locator('.stage').boundingBox())!
  const swipe = async (from: number, to: number) => {
    await page.mouse.move(box.x + box.width * from, box.y + box.height / 2)
    await page.mouse.down()
    await page.mouse.move(box.x + box.width * to, box.y + box.height / 2)
    await page.mouse.up()
  }
  await swipe(0.6, 0.2)
  await expect(item(page, 'High-Tops')).toHaveAttribute('aria-pressed', 'true')
  await swipe(0.6, 0.2)
  await expect(item(page, 'Stiefeletten')).toHaveAttribute('aria-pressed', 'true')
  await swipe(0.2, 0.6)
  await expect(item(page, 'High-Tops')).toHaveAttribute('aria-pressed', 'true')
})

test('keeps locked slots when shuffling, and undoes a shuffle in one step', async ({ page }) => {
  await startBlank(page)
  await item(page, 'Karohemd').click()
  await page.getByRole('button', { name: 'Oberteil festhalten' }).click()
  const before = await worn(page)

  await page.getByRole('button', { name: 'Mischen' }).click()
  await expect(slot(page, 'Oberteil').getByRole('img', { name: 'Oberteil ist festgehalten' })).toBeVisible()
  await expect.poll(async () => (await worn(page)).length).toBeGreaterThan(before.length)
  const shuffled = await worn(page)
  expect(shuffled.filter((id) => id.startsWith('top-'))).toEqual(['top-check-shirt'])

  await page.getByRole('button', { name: 'Rückgängig' }).click()
  await expect.poll(() => worn(page)).toEqual(before)
  await page.getByRole('button', { name: 'Wiederholen' }).click()
  await expect.poll(() => worn(page)).toEqual(shuffled)
})

test('filters items, shows them in the wanted colour and clears an empty result', async ({ page }) => {
  await startBlank(page)
  await slot(page, 'Schuhe').click()
  const pick = async (...names: string[]) => {
    await page.getByRole('button', { name: /^Filter/ }).click()
    const dialog = page.getByRole('dialog', { name: 'Filter' })
    for (const name of names) await dialog.getByRole('radio', { name, exact: true }).check()
    await dialog.getByRole('button', { name: 'Schließen' }).click()
  }
  await pick('Blau', 'Winter')
  await expect(page.getByRole('list', { name: /Auswahl/ }).getByRole('button')).toHaveText(['Ohne', 'High-Tops', 'Sneaker', 'Gummistiefel'])
  await item(page, 'Sneaker').click()
  await expect(page.getByRole('radio', { name: 'Dunkelblau' })).toBeChecked()

  await pick('Lila', 'Familie')
  await expect(page.getByText('Dazu gibt es hier nichts.')).toBeVisible()
  await page.getByRole('button', { name: 'Filter löschen' }).click()
  await expect(page.getByRole('list', { name: /Auswahl/ }).getByRole('button')).toHaveCount(7)
})

test('starts from a ready-made look or a shuffled one', async ({ page }) => {
  await setUpAvatar(page)
  await page.getByRole('button', { name: /Regentag/ }).click()
  await expect.poll(() => worn(page)).toEqual(expect.arrayContaining(['shawl-hijab', 'shoes-rain-boots', 'acc-backpack']))

  await page.getByRole('button', { name: 'Neuer Look' }).click()
  await page.getByRole('button', { name: /Überrasch mich/ }).click()
  await expect.poll(async () => (await worn(page)).length).toBeGreaterThan(3)
})

test('swaps an item in under 0.2 seconds', async ({ page }) => {
  await startBlank(page)
  await item(page, 'Hoodie').click()
  await allItemsLoaded(page)
  const times = await page.evaluate(async () => {
    const frame = () => new Promise(requestAnimationFrame)
    const out: number[] = []
    for (const id of ['top-polo', 'top-kurta', 'top-check-shirt', 'top-turtleneck']) {
      const start = performance.now()
      document.querySelector<HTMLButtonElement>(`[data-item="${id}"]`)!.click()
      while (!document.querySelector(`.stage [data-layer="${id}"] path`)) await frame()
      await frame()
      out.push(performance.now() - start)
    }
    return out
  })
  expect(Math.max(...times)).toBeLessThan(200)
})
