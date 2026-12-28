import { expect, item, saveAs, startBlank, test } from './fixtures.ts'

// The fixture already fails every test that contacts another server or sends data.
test('leaves nothing outside its own storage', async ({ page, context }) => {
  await startBlank(page)
  await item(page, 'Hoodie').click()
  await saveAs(page, 'Privat', 'Freizeit')
  expect(await context.cookies()).toEqual([])
  const kept = await page.evaluate(async () => ({
    local: Object.keys(localStorage),
    session: Object.keys(sessionStorage),
    databases: (await indexedDB.databases()).map((d) => d.name),
  }))
  expect(kept).toEqual({ local: [], session: [], databases: ['styleomatic'] })
})

test('the security policy blocks other servers', async ({ page }) => {
  const response = await page.goto('./')
  expect(response!.headers()['content-security-policy']).toContain("connect-src 'self'")
  expect(response!.headers()['content-security-policy']).toContain("default-src 'none'")
})
