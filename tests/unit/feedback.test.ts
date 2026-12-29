import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { check } from '../../feedback/check.ts'
import { issueFor } from '../../feedback/github.ts'
import { createHandler, type Services } from '../../feedback/handler.ts'
import { mailFor } from '../../feedback/mail.ts'

const good = { name: 'Zoë-Marie', email: 'zoe@example.com', message: 'Ich hätte gern mehr Hüte.', language: 'de' as const }
const issue = { number: 12, url: 'https://github.com/example/app/issues/12' }

describe('checking feedback', () => {
  it('accepts and trims normal feedback', () => {
    expect(check({ ...good, name: ' Zoë-Marie ', message: ' Hallo\r\nWelt ' })).toEqual({ ...good, message: 'Hallo\nWelt' })
  })

  it.each([
    ['name', { name: '' }],
    ['name', { name: 'Gewinn auf boese.example' }],
    ['name', { name: 'a'.repeat(41) }],
    ['name', { name: 'Zoë\nBcc x' }],
    ['email', { email: 'zoe' }],
    ['email', { email: 'zoe@example.com, max@example.com' }],
    ['email', { email: 'zoe@example.com\nBcc: max@example.com' }],
    ['message', { message: '  ' }],
    ['message', { message: 'a'.repeat(2001) }],
    ['message', { message: 5 }],
    ['contact', { message: 'Schreib mir: zoe@example.com' }],
    ['contact', { message: 'Ruf an: 0170 1234567' }],
    ['contact', { message: 'Ruf an: +49 170/123 45 67' }],
  ])('refuses a bad %s: %j', (problem, change) => expect(check({ ...good, ...change })).toBe(problem))

  it.each(['Seit dem 01.12.2026 geht es nicht.', 'Fehler 404 bei 10 von 20 Looks', 'Super 👩‍🎤!'])('allows "%s"', (message) =>
    expect(check({ ...good, message })).toEqual({ ...good, message }),
  )

  it('takes only the languages of the app', () => {
    expect(check({ ...good, language: 'en' })).toMatchObject({ language: 'en' })
    for (const language of [undefined, 'fr', 'constructor', 5]) expect(check({ ...good, language })).toMatchObject({ language: 'de' })
  })

  it.each([undefined, null, 'text', []])('survives %j', (input) => expect(check(input)).toBe('name'))
})

describe('the public issue', () => {
  it('has a short title from the first line', () => {
    expect(issueFor('Mehr Hüte\nbitte').title).toBe('Feedback: Mehr Hüte')
    expect(issueFor('x'.repeat(200)).title).toBe(`Feedback: ${'x'.repeat(59)}…`)
  })

  it('cannot be broken out of with backticks', () => {
    const { body } = issueFor('```\n@someone\n````')
    expect(body).toContain('\n`````text\n```\n@someone\n````\n`````\n')
  })

  it('breaks long lines and loses no text', () => {
    const long = `${'wort '.repeat(60)}${'x'.repeat(250)}`
    const lines = issueFor(long).body.split('```')[1]!.replace(/^text\n/, '').trimEnd().split('\n')
    expect(Math.max(...lines.map((l) => l.length))).toBeLessThanOrEqual(100)
    expect(lines[0]).toBe('wort '.repeat(20).trimEnd())
    expect(lines.join('').replaceAll(' ', '')).toBe(long.replaceAll(' ', ''))
  })
})

it.each([['de', 'Dein Feedback'], ['en', 'Your feedback']] as const)('the email in %s holds the link and not the message', (language, subject) => {
  const mail = mailFor({ ...good, language }, issue)
  expect(mail.subject).toContain(subject)
  expect(mail.to).toEqual({ name: '', address: good.email })
  expect(mail.text).toContain(issue.url)
  expect(mail.text).not.toContain(good.message)
})

describe('the service', () => {
  let server: Server
  let url: string
  let log: string[]
  const createIssue = vi.fn<Services['createIssue']>()
  const sendMail = vi.fn<Services['sendMail']>()

  beforeEach(async () => {
    log = []
    createIssue.mockReset().mockResolvedValue(issue)
    sendMail.mockReset().mockResolvedValue()
    server = createServer(createHandler({ createIssue, sendMail, log: (line) => log.push(line), perDay: 2 }))
    await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))
    url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`
  })
  afterEach(() => void server.close())

  const send = async (body: unknown, type = 'application/json') => {
    const response = await fetch(url, { method: 'POST', headers: { 'Content-Type': type }, body: JSON.stringify(body) })
    return [response.status, await response.json()]
  }

  it('says that it is ready', async () => expect(await (await fetch(url)).json()).toEqual({ ready: true }))

  it('creates the issue from the message alone, then sends the email', async () => {
    expect(await send(good)).toEqual([201, { ...issue, emailed: true }])
    expect(createIssue).toHaveBeenCalledExactlyOnceWith(good.message)
    expect(sendMail).toHaveBeenCalledExactlyOnceWith(good, issue)
  })

  it('still gives the link when the email fails, and logs nothing personal', async () => {
    sendMail.mockRejectedValue(Object.assign(new Error(`550 no mailbox ${good.email}`), { code: 'EENVELOPE', responseCode: 550 }))
    expect(await send(good)).toEqual([201, { ...issue, emailed: false }])
    expect(log.join()).toContain('EENVELOPE 550')
    expect(log.join()).not.toMatch(/zoe|Hüte/i)
  })

  it('sends no email without an issue', async () => {
    createIssue.mockRejectedValue(new Error('GitHub answered 401'))
    expect(await send(good)).toEqual([502, { problem: 'failed' }])
    expect(sendMail).not.toHaveBeenCalled()
  })

  it('refuses bad, foreign and oversized requests', async () => {
    expect(await send({ ...good, email: 'x' })).toEqual([422, { problem: 'email' }])
    expect(await send(good, 'text/plain')).toEqual([415, { problem: 'failed' }])
    expect((await send({ ...good, message: 'a'.repeat(20_000) }))[0]).toBe(422)
    expect(createIssue).not.toHaveBeenCalled()
  })

  it('stops after the daily limit and starts again the next day', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2027-01-01T12:00:00Z') })
    try {
      await send(good)
      await send(good)
      expect(await send(good)).toEqual([429, { problem: 'busy' }])
      vi.setSystemTime(new Date('2027-01-02T00:00:01Z'))
      expect((await send(good))[0]).toBe(201)
    } finally {
      vi.useRealTimers()
    }
  })
})
