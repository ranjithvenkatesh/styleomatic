import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { expect, test } from './fixtures.ts'

// Requests that pass through the service worker cannot be answered by a test.
test.use({ maySend: ['/styleomatic/feedback'], serviceWorkers: 'block' })

const link = 'https://github.com/example/app/issues/12'

/** Stands in for the feedback service. Returns what the app sent. */
async function service(page: Page, ...answers: [number, object][]) {
  const got: unknown[] = []
  await page.route('**/styleomatic/feedback', async (route) => {
    if (route.request().method() === 'GET') return route.fulfill({ json: { ready: true } })
    got.push(route.request().postDataJSON())
    const [status, json] = answers.shift()!
    return route.fulfill({ status, json })
  })
  return got
}

async function fillIn(page: Page) {
  await page.goto('./#/settings')
  await page.getByRole('button', { name: 'Feedback geben' }).click()
  const form = page.getByRole('dialog', { name: 'Feedback' })
  await form.getByLabel('Name').fill('Zoë')
  await form.getByLabel('E-Mail').fill('zoe@example.com')
  await form.getByLabel('Deine Nachricht').fill('Mehr Hüte bitte!')
  return form
}

test('sends feedback and shows the link to the issue', async ({ page }) => {
  const got = await service(page, [201, { number: 12, url: link, emailed: true }])
  const form = await fillIn(page)
  await expect(form).toContainText('kann jeder im Internet auf GitHub lesen')
  expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()).violations).toEqual([])
  await form.getByRole('button', { name: 'Abschicken' }).click()
  const thanks = page.getByRole('dialog', { name: 'Danke für dein Feedback!' })
  await expect(thanks).toContainText('zoe@example.com')
  await expect(thanks.getByRole('link', { name: 'Dein Feedback ansehen (Nr. 12)' })).toHaveAttribute('href', link)
  expect(got).toEqual([{ name: 'Zoë', email: 'zoe@example.com', message: 'Mehr Hüte bitte!', language: 'de' }])
})

test('says so when the email could not be sent', async ({ page }) => {
  await service(page, [201, { number: 12, url: link, emailed: false }])
  await (await fillIn(page)).getByRole('button', { name: 'Abschicken' }).click()
  await expect(page.getByRole('dialog')).toContainText('die E-Mail ließ sich nicht verschicken')
  await expect(page.getByRole('link', { name: /Nr\. 12/ })).toBeVisible()
})

test('sends nothing until every field is filled in', async ({ page }) => {
  const got = await service(page)
  const form = await fillIn(page)
  await form.getByLabel('E-Mail').fill('')
  await form.getByRole('button', { name: 'Abschicken' }).click()
  await expect(form.getByLabel('E-Mail')).toBeFocused()
  expect(got).toEqual([])
})

test('has no form when the service is not there', async ({ page }) => {
  await page.goto('./#/settings')
  await page.waitForLoadState('networkidle')
  await expect(page.getByRole('heading', { name: 'Deine Daten' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Feedback geben' })).toHaveCount(0)
})

test.describe('after a problem', () => {
  test('keeps the text and explains what to change', async ({ page }) => {
    // The browser itself logs refused requests as errors, which the fixture would count.
    await page.addInitScript(() => {
      const real = window.fetch
      window.fetch = async (...args) => {
        const response = await real(...args)
        const { refused } = args[1]?.method === 'POST' ? await response.clone().json() : { refused: 0 }
        return refused ? new Response(await response.text(), { status: refused }) : response
      }
    })
    await service(page, [200, { refused: 422, problem: 'contact' }], [200, { refused: 429 }])
    const form = await fillIn(page)
    await form.getByRole('button', { name: 'Abschicken' }).click()
    await expect(form.getByRole('alert')).toContainText('Telefonnummer')
    await expect(form.getByLabel('Deine Nachricht')).toHaveValue('Mehr Hüte bitte!')
    await form.getByRole('button', { name: 'Abschicken' }).click()
    await expect(form.getByRole('alert')).toContainText('sehr viel Feedback')
  })
})
