import 'fake-indexeddb/auto'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createHandler } from '../../accounts/handler.ts'
import { mailFor } from '../../accounts/mail.ts'
import type { Change, LinkRequest, SyncAnswer, SyncRequest } from '../../accounts/protocol.ts'
import { openStore, type Store } from '../../accounts/store.ts'
import type { Drawing, SavedLook } from '../../src/domain/types.ts'
import { deleteStorage, openStorage, type Storage } from '../../src/storage/db.ts'
import { syncAll } from '../../src/sync.ts'
import { wear } from './helpers.ts'

const look = (id: string, name = id, updatedAt = '2026-01-01T00:00:00.000Z'): SavedLook => ({
  id, name, occasion: 'school', outfit: wear('hair-fade', 'top-polo'), createdAt: '2026-01-01T00:00:00.000Z', updatedAt,
})
function png(size = 40, width = 800) {
  const bytes = new Uint8Array(size)
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  new DataView(bytes.buffer).setUint32(16, width)
  new DataView(bytes.buffer).setUint32(20, 1720)
  return bytes
}
const drawing = (id: string, size?: number): Drawing => ({
  id, slot: 'top', name: id, colour: '#2f9e8f', back: true, createdAt: '2026-01-01T00:00:00.000Z', image: new Blob([png(size)], { type: 'image/png' }),
})
const change = (id: string, at: string, name: string | null = id): Change => ({ kind: 'look', id, at, value: name === null ? null : look(id, name) })

let store: Store
let server: Server
let url: string
let log: string[]
const sendMail = vi.fn<(request: LinkRequest, link: { token: string; reset: boolean }) => Promise<void>>()

beforeEach(async () => {
  log = []
  store = openStore(':memory:')
  sendMail.mockReset().mockResolvedValue()
  server = createServer(createHandler({ store, sendMail, log: (line) => log.push(line), mailsPerDay: 8 }))
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`
})
afterEach(async () => {
  vi.useRealTimers()
  server.close()
  store.close()
  await deleteStorage()
})

async function send(method: string, path: string, body?: unknown, cookie = '', type = 'application/json') {
  const response = await fetch(url + path, {
    method, headers: { Cookie: cookie, ...(body !== undefined && { 'Content-Type': type }) }, ...(body !== undefined && { body: JSON.stringify(body) }),
  })
  return { status: response.status, body: await response.json(), cookie: response.headers.get('set-cookie') ?? '' }
}

const PASSWORD = 'lang genug für alle'
const askLink = async (email = 'zoe@example.com') => {
  expect((await send('POST', 'email-link', { email, language: 'de' })).status).toBe(202)
  return sendMail.mock.lastCall![1]
}
const sessionFrom = ({ status, body, cookie }: Awaited<ReturnType<typeof send>>) => {
  expect(status).toBe(201)
  return { account: body as { id: string; email: string }, cookie: cookie.split(';')[0]! }
}
const useLink = async (token: string, password = PASSWORD) => send('POST', 'link/use', { token, password })
const password = (email = 'zoe@example.com', word = PASSWORD) => send('POST', 'session', { email, password: word })
/** Signs in, and creates the account the first time. */
async function signIn(email = 'zoe@example.com') {
  return sessionFrom(store.hasAccount(email) ? await password(email) : await useLink((await askLink(email)).token))
}
type Signed = Awaited<ReturnType<typeof signIn>>
const sync = ({ account, cookie }: Signed, changes: unknown[] = [], since = 0) =>
  send('POST', 'sync', { account: account.id, since, changes }, cookie)

describe('signing up and in', () => {
  it('creates an account with the link from the email, and then takes the password', async () => {
    const link = await askLink(' Zoe@Example.com ')
    expect(link.reset).toBe(false)
    expect((await send('POST', 'link', { token: link.token })).body).toEqual({ email: 'zoe@example.com', reset: false })
    expect(store.hasAccount('zoe@example.com')).toBe(false)
    const first = sessionFrom(await useLink(link.token))
    expect(sessionFrom(await password('ZOE@example.com')).account).toEqual(first.account)
    expect((await password(undefined, 'falsch')).body).toEqual({ problem: 'wrong' })
    expect((await password('max@example.com')).body).toEqual({ problem: 'wrong' })
  })

  it('protects the cookie', async () => {
    const { cookie } = await useLink((await askLink()).token)
    for (const part of ['HttpOnly', 'Secure', 'SameSite=Strict']) expect(cookie).toContain(part)
  })

  it('takes a link once, only the newest one, and only with a long password', async () => {
    const old = await askLink()
    const { token } = await askLink()
    expect((await useLink(old.token)).body).toEqual({ problem: 'link' })
    expect((await useLink(token, 'zu kurz')).body).toEqual({ problem: 'password' })
    expect((await useLink(token)).status).toBe(201)
    expect((await useLink(token)).body).toEqual({ problem: 'link' })
    expect((await send('POST', 'link', { token })).body).toEqual({ problem: 'link' })
  })

  it('sets a new password and signs out every other device', async () => {
    const before = await signIn()
    const link = await askLink()
    expect(link.reset).toBe(true)
    const after = sessionFrom(await useLink(link.token, 'ein neues Passwort'))
    expect(after.account).toEqual(before.account)
    expect((await sync(before)).status).toBe(401)
    expect((await sync(after)).status).toBe(200)
    expect((await password()).status).toBe(422)
    expect((await password(undefined, 'ein neues Passwort')).status).toBe(201)
  })

  it('does not tell who has an account', async () => {
    await signIn()
    const answers = [await send('POST', 'email-link', { email: 'zoe@example.com' }), await send('POST', 'email-link', { email: 'new@example.com' })]
    expect(answers[0]).toEqual(answers[1])
  })

  it('forgets links after a week and sessions after 60 days without use', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2027-01-01T12:00:00Z') })
    const late = await askLink('max@example.com')
    const zoe = await signIn()
    vi.setSystemTime(new Date('2027-01-08T12:00:01Z'))
    expect((await useLink(late.token)).body).toEqual({ problem: 'link' })
    vi.setSystemTime(new Date('2027-02-20T12:00:00Z'))
    expect((await sync(zoe)).cookie).toContain('Max-Age=5184000')
    vi.setSystemTime(new Date('2027-04-10T12:00:00Z'))
    expect((await sync(zoe)).status).toBe(200)
    vi.setSystemTime(new Date('2027-07-01T12:00:00Z'))
    expect((await sync(zoe)).status).toBe(401)
  })

  it('slows down guessing, and lets other people in', async () => {
    await signIn()
    for (let i = 0; i < 10; i++) expect((await password(undefined, 'geraten')).status).toBe(422)
    expect((await password()).status).toBe(429)
    const other = await fetch(`${url}session`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': '192.0.2.9' },
      body: JSON.stringify({ email: 'zoe@example.com', password: PASSWORD }),
    })
    expect(other.status).toBe(201)
  })

  it('stops a flood of emails, to one address and in total', async () => {
    for (let i = 0; i < 3; i++) await askLink()
    expect((await send('POST', 'email-link', { email: 'zoe@example.com' })).status).toBe(429)
    for (let i = 0; i < 5; i++) await askLink(`max${i}@example.com`)
    expect((await send('POST', 'email-link', { email: 'new@example.com' })).status).toBe(429)
    expect(sendMail).toHaveBeenCalledTimes(8)
  })

  it('refuses bad and foreign requests and logs nothing personal', async () => {
    expect((await send('POST', 'email-link', { email: 'zoe' })).body).toEqual({ problem: 'email' })
    expect((await send('POST', 'email-link', { email: 'a@example.com' }, '', 'text/plain')).status).toBe(415)
    expect((await send('GET', 'constructor')).status).toBe(404)
    expect((await send('POST', 'session', { email: 'zoe@example.com', password: 5 })).status).toBe(422)
    expect((await send('POST', 'link/use', { token: null })).status).toBe(422)
    sendMail.mockRejectedValue(Object.assign(new Error('550 zoe@example.com'), { code: 'EENVELOPE' }))
    expect((await send('POST', 'email-link', { email: 'zoe@example.com' })).status).toBe(502)
    expect(log.join()).toContain('EENVELOPE')
    expect(log.join()).not.toMatch(/zoe/)
  })

  it.each(['de', 'en'] as const)('writes the emails in %s', (language) => {
    const mail = (reset: boolean) => mailFor({ email: 'zoe@example.com', language }, { token: 'abc', reset }, 'https://example.com/app')
    for (const reset of [true, false]) expect(mail(reset).text).toContain('\nhttps://example.com/app/#/link/abc\n')
    expect(mail(true).text).not.toBe(mail(false).text)
  })
})

describe('what is stored in an account', () => {
  it('needs a session, ends with it, and is never shown to another account', async () => {
    const [zoe, max] = [await signIn(), await signIn('max@example.com')]
    await sync(zoe, [change('l1', '2026-01-01T00:00:00Z')])
    expect((await sync(zoe)).body.changes).toHaveLength(1)
    expect((await sync(max)).body.changes).toEqual([])
    expect((await sync({ ...zoe, cookie: '' })).status).toBe(401)
    // Another window signed in to another account: nothing may end up in the wrong one.
    expect((await sync({ ...zoe, cookie: max.cookie })).status).toBe(401)
    await send('DELETE', 'session', undefined, zoe.cookie)
    expect((await sync(zoe)).body).toEqual({ problem: 'signedOut' })
  })

  it('keeps the newest change, whatever arrives last', async () => {
    const zoe = await signIn()
    await sync(zoe, [change('l1', '2026-01-03T00:00:00Z', 'Neu')])
    const late = await sync(zoe, [change('l1', '2026-01-02T00:00:00Z', 'Alt')], 1)
    expect(late.body.changes).toMatchObject([{ value: { name: 'Neu' } }])
    await sync(zoe, [change('l1', '2026-01-04T00:00:00Z', null)])
    expect((await sync(zoe)).body.changes).toMatchObject([{ id: 'l1', value: null }])
  })

  it('does not let a clock that is ahead win for ever', async () => {
    const zoe = await signIn()
    await sync(zoe, [change('l1', '2099-01-01T00:00:00Z', 'Zukunft')])
    await new Promise((done) => setTimeout(done, 5))
    await sync(zoe, [change('l1', new Date().toISOString(), 'Jetzt')])
    expect((await sync(zoe)).body.changes).toMatchObject([{ value: { name: 'Jetzt' } }])
  })

  it('stores nothing if one part is wrong', async () => {
    const zoe = await signIn()
    const good = change('l1', '2026-01-01T00:00:00Z')
    const { image: _, ...details } = drawing('d1')
    const bad = [
      { ...good, kind: 'other' }, { ...good, id: 'l2' }, { ...good, at: 'now' }, { ...good, value: { ...look('l1'), name: 'x'.repeat(81) } },
      { ...good, kind: 'drawing', id: 'd1', value: details },
      { ...good, kind: 'drawing', id: 'd1', value: details, image: Buffer.from(png(40, 801)).toString('base64') },
    ]
    for (const one of bad) expect((await sync(zoe, [good, one])).status).toBe(422)
    expect((await sync(zoe)).body.changes).toEqual([])
  })

  it('deletes the account with everything in it', async () => {
    const zoe = await signIn()
    await sync(zoe, [change('l1', '2026-01-01T00:00:00Z')])
    expect((await send('DELETE', '', undefined, zoe.cookie)).status).toBe(200)
    expect((await sync(zoe)).status).toBe(401)
    const again = await signIn()
    expect(again.account.id).not.toBe(zoe.account.id)
    expect((await sync(again)).body.changes).toEqual([])
  })
})

describe('the app and its account', () => {
  const noNews = async () => {}
  const online = (cookie: string) => async (request: SyncRequest): Promise<SyncAnswer> => {
    const { status, body } = await send('POST', 'sync', request, cookie)
    if (status !== 200) throw new Error(body.problem)
    return body
  }
  /** Another phone: the same account with an empty database. */
  async function newPhone(old: Storage) {
    old.close()
    await deleteStorage()
    const zoe = await signIn()
    const phone = await openStorage()
    await phone.startAccount(zoe.account)
    return { phone, go: () => syncAll(phone, online(zoe.cookie), noNews) }
  }

  it('notes nothing without an account', async () => {
    const s = await openStorage()
    await s.putLook(look('l1'))
    await s.deleteLook('l1')
    expect(await s.waiting()).toEqual([])
    s.close()
  })

  it('takes everything to another phone, also large drawings', async () => {
    const first = await openStorage()
    await first.set('avatar', { shape: 'e', skin: 'skin-2', face: 'face-grin' })
    await first.putLook(look('l1'))
    for (const id of ['d1', 'd2', 'd3']) await first.putDrawing(drawing(id, 1_500_000))
    const zoe = await signIn()
    await first.startAccount(zoe.account)
    await syncAll(first, online(zoe.cookie), noNews)
    expect(await first.waiting()).toEqual([])

    const { phone, go } = await newPhone(first)
    // Made up only to get into the app: the one in the account wins.
    await phone.db.put('settings', { shape: 'a', skin: 'skin-1', face: 'face-calm' }, 'avatar')
    await phone.startAccount({ ...zoe.account, id: 'other' })
    await phone.startAccount(zoe.account)
    await go()
    expect((await phone.get('avatar'))?.shape).toBe('e')
    expect(await phone.looks()).toEqual([look('l1')])
    const own = await phone.drawings()
    expect(own.map((d) => [d.id, d.image.size, d.image.type])).toEqual(['d1', 'd2', 'd3'].map((id) => [id, 1_500_000, 'image/png']))
    phone.close()
  })

  it('joins looks from before signing in, and passes on deletions', async () => {
    const zoe = await signIn()
    await sync(zoe, [change('there', '2026-01-01T00:00:00Z'), change('gone', '2026-01-01T00:00:00Z')])
    const s = await openStorage()
    await s.putLook(look('here'))
    await s.startAccount(zoe.account)
    await syncAll(s, online(zoe.cookie), noNews)
    expect((await s.looks()).map((l) => l.id).sort()).toEqual(['gone', 'here', 'there'])

    await sync(zoe, [change('gone', new Date().toISOString(), null)])
    await s.deleteLook('there')
    await syncAll(s, online(zoe.cookie), noNews)
    expect((await s.looks()).map((l) => l.id)).toEqual(['here'])
    const { body } = await sync(zoe)
    expect((body as SyncAnswer).changes.filter((c) => c.value).map((c) => c.id)).toEqual(['here'])
    s.close()
  })

  it('keeps a change made while sending', async () => {
    const zoe = await signIn()
    const s = await openStorage()
    await s.startAccount(zoe.account)
    await s.putLook(look('l1', 'Eins'))
    let first = true
    const slow = async (request: SyncRequest) => {
      const answer = await online(zoe.cookie)(request)
      if (first) {
        await new Promise((done) => setTimeout(done, 5))
        await s.putLook(look('l1', 'Zwei'))
      }
      first = false
      return answer
    }
    await syncAll(s, slow, noNews)
    expect((await s.waiting()).map((w) => w.id)).toEqual(['l1'])
    await syncAll(s, slow, noNews)
    expect((await sync(zoe)).body.changes).toMatchObject([{ value: { name: 'Zwei' } }])
    s.close()
  })

  it('waits without internet and after the session ended', async () => {
    const zoe = await signIn()
    const s = await openStorage()
    await s.startAccount(zoe.account)
    await s.putLook(look('l1'))
    const offline = () => Promise.reject(new Error('offline'))
    await expect(syncAll(s, offline, noNews)).rejects.toThrow()
    await s.markSignedOut()
    await syncAll(s, offline, noNews)
    expect(await s.waiting()).toHaveLength(1)
    await s.startAccount(zoe.account)
    await syncAll(s, online(zoe.cookie), noNews)
    expect(await s.waiting()).toEqual([])
    s.close()
  })

  it('puts a backup into the account too', async () => {
    const zoe = await signIn()
    const s = await openStorage()
    await s.startAccount(zoe.account)
    await s.putLook(look('old'))
    await syncAll(s, online(zoe.cookie), noNews)
    await s.replaceAll({ settings: {}, looks: [look('new')], drawings: [] })
    await syncAll(s, online(zoe.cookie), noNews)
    expect((await s.looks()).map((l) => l.id)).toEqual(['new'])
    expect((await s.get('account'))?.email).toBe('zoe@example.com')
    s.close()
  })
})
