import 'fake-indexeddb/auto'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createHandler } from '../../accounts/handler.ts'
import { mailFor } from '../../accounts/mail.ts'
import type { Change, CodeRequest, SyncAnswer, SyncRequest } from '../../accounts/protocol.ts'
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
const sendMail = vi.fn<(request: CodeRequest, code: string | undefined) => Promise<void>>()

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

const askCode = async (email = 'zoe@example.com', register = true) => {
  const { body } = await send('POST', 'code', { email, register, language: 'de' })
  return { request: body.request as string, code: sendMail.mock.lastCall![1]! }
}
async function signIn(email?: string, register?: boolean) {
  const { status, body, cookie } = await send('POST', 'session', await askCode(email, register))
  expect(status).toBe(201)
  return { account: body as { id: string; email: string }, cookie: cookie.split(';')[0]! }
}
const sync = (cookie: string, changes: unknown[] = [], since = 0) => send('POST', 'sync', { since, changes }, cookie)

describe('signing up and in', () => {
  it('creates an account with the code from the email, and finds it again', async () => {
    const first = await signIn(' Zoe@Example.com ')
    expect(first.account.email).toBe('zoe@example.com')
    expect((await signIn('zoe@example.com', false)).account).toEqual(first.account)
    // Signing up twice also ends in the same account.
    expect((await signIn()).account).toEqual(first.account)
  })

  it('protects the cookie', async () => {
    const { cookie } = await send('POST', 'session', await askCode())
    for (const part of ['HttpOnly', 'Secure', 'SameSite=Strict']) expect(cookie).toContain(part)
  })

  it('creates no account by signing in, and tells only the owner of the address', async () => {
    const answer = await send('POST', 'code', { email: 'new@example.com', register: false })
    expect(sendMail.mock.lastCall![1]).toBeUndefined()
    await askCode()
    const known = await send('POST', 'code', { email: 'zoe@example.com', register: true })
    expect([answer.status, Object.keys(answer.body)]).toEqual([known.status, Object.keys(known.body)])
    expect(store.hasAccount('new@example.com')).toBe(false)
  })

  it('allows five wrong codes, and each code once', async () => {
    const { request, code } = await askCode()
    const wrong = code === '00000000' ? '00000001' : '00000000'
    for (let i = 0; i < 5; i++) expect((await send('POST', 'session', { request, code: wrong })).body).toEqual({ problem: 'code' })
    expect((await send('POST', 'session', { request, code })).body).toEqual({ problem: 'expired' })
    const next = await askCode()
    // As written in the email, with a space.
    expect((await send('POST', 'session', { ...next, code: `${next.code.slice(0, 4)} ${next.code.slice(4)}` })).status).toBe(201)
    expect((await send('POST', 'session', next)).body).toEqual({ problem: 'expired' })
  })

  it('forgets codes after 15 minutes and sessions after half a year', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2027-01-01T12:00:00Z') })
    const late = await askCode()
    const { cookie } = await signIn()
    vi.setSystemTime(new Date('2027-01-01T12:16:00Z'))
    expect((await send('POST', 'session', late)).body).toEqual({ problem: 'expired' })
    // Using the app keeps the session alive.
    vi.setSystemTime(new Date('2027-05-01T12:00:00Z'))
    expect((await sync(cookie)).cookie).toContain('Max-Age=15552000')
    vi.setSystemTime(new Date('2027-10-01T12:00:00Z'))
    expect((await sync(cookie)).status).toBe(200)
    vi.setSystemTime(new Date('2028-05-01T12:00:00Z'))
    expect((await sync(cookie)).status).toBe(401)
  })

  it('stops a flood of emails, to one address and in total', async () => {
    for (let i = 0; i < 5; i++) await askCode()
    expect((await send('POST', 'code', { email: 'zoe@example.com', register: true })).status).toBe(429)
    for (let i = 0; i < 3; i++) await askCode('max@example.com')
    expect((await send('POST', 'code', { email: 'new@example.com', register: true })).status).toBe(429)
    expect(sendMail).toHaveBeenCalledTimes(8)
  })

  it('refuses bad and foreign requests and logs nothing personal', async () => {
    expect((await send('POST', 'code', { email: 'zoe' })).body).toEqual({ problem: 'email' })
    expect((await send('POST', 'code', { email: 'a@example.com' }, '', 'text/plain')).status).toBe(415)
    expect((await send('GET', 'constructor')).status).toBe(404)
    sendMail.mockRejectedValue(Object.assign(new Error('550 zoe@example.com'), { code: 'EENVELOPE' }))
    expect((await send('POST', 'code', { email: 'zoe@example.com', register: true })).status).toBe(502)
    expect(log.join()).toContain('EENVELOPE')
    expect(log.join()).not.toMatch(/zoe/)
  })

  it.each(['de', 'en'] as const)('writes the emails in %s', (language) => {
    const request = { email: 'zoe@example.com', language, register: true }
    expect(mailFor(request, '12345678').text).toContain('\n1234 5678\n')
    expect(mailFor(request, undefined).text).not.toMatch(/\d/)
  })
})

describe('what is stored in an account', () => {
  it('needs a session, ends with it, and is never shown to another account', async () => {
    const [zoe, max] = [await signIn(), await signIn('max@example.com')]
    await sync(zoe.cookie, [change('l1', '2026-01-01T00:00:00Z')])
    expect((await sync(zoe.cookie)).body.changes).toHaveLength(1)
    expect((await sync(max.cookie)).body.changes).toEqual([])
    expect((await sync('')).status).toBe(401)
    await send('DELETE', 'session', undefined, zoe.cookie)
    expect((await sync(zoe.cookie)).body).toEqual({ problem: 'signedOut' })
  })

  it('keeps the newest change, whatever arrives last', async () => {
    const { cookie } = await signIn()
    await sync(cookie, [change('l1', '2026-01-03T00:00:00Z', 'Neu')])
    const late = await sync(cookie, [change('l1', '2026-01-02T00:00:00Z', 'Alt')], 1)
    expect(late.body.changes).toMatchObject([{ value: { name: 'Neu' } }])
    await sync(cookie, [change('l1', '2026-01-04T00:00:00Z', null)])
    expect((await sync(cookie)).body.changes).toMatchObject([{ id: 'l1', value: null }])
  })

  it('does not let a clock that is ahead win for ever', async () => {
    const { cookie } = await signIn()
    await sync(cookie, [change('l1', '2099-01-01T00:00:00Z', 'Zukunft')])
    await new Promise((done) => setTimeout(done, 5))
    await sync(cookie, [change('l1', new Date().toISOString(), 'Jetzt')])
    expect((await sync(cookie)).body.changes).toMatchObject([{ value: { name: 'Jetzt' } }])
  })

  it('stores nothing if one part is wrong', async () => {
    const { cookie } = await signIn()
    const good = change('l1', '2026-01-01T00:00:00Z')
    const { image: _, ...details } = drawing('d1')
    const bad = [
      { ...good, kind: 'other' }, { ...good, id: 'l2' }, { ...good, at: 'now' }, { ...good, value: { ...look('l1'), name: 'x'.repeat(81) } },
      { ...good, kind: 'drawing', id: 'd1', value: details },
      { ...good, kind: 'drawing', id: 'd1', value: details, image: Buffer.from(png(40, 801)).toString('base64') },
    ]
    for (const one of bad) expect((await sync(cookie, [good, one])).status).toBe(422)
    expect((await sync(cookie)).body.changes).toEqual([])
  })

  it('deletes the account with everything in it', async () => {
    const { cookie, account } = await signIn()
    await sync(cookie, [change('l1', '2026-01-01T00:00:00Z')])
    expect((await send('DELETE', '', undefined, cookie)).status).toBe(200)
    expect((await sync(cookie)).status).toBe(401)
    const again = await signIn()
    expect(again.account.id).not.toBe(account.id)
    expect((await sync(again.cookie)).body.changes).toEqual([])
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
    const { cookie, account } = await signIn()
    const phone = await openStorage()
    await phone.startAccount(account)
    return { phone, go: () => syncAll(phone, online(cookie), noNews) }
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
    const { cookie, account } = await signIn()
    await first.startAccount(account)
    await syncAll(first, online(cookie), noNews)
    expect(await first.waiting()).toEqual([])

    const { phone, go } = await newPhone(first)
    // Made up only to get into the app: the one in the account wins.
    await phone.db.put('settings', { shape: 'a', skin: 'skin-1', face: 'face-calm' }, 'avatar')
    await phone.startAccount({ ...account, id: 'other' })
    await phone.startAccount(account)
    await go()
    expect((await phone.get('avatar'))?.shape).toBe('e')
    expect(await phone.looks()).toEqual([look('l1')])
    const own = await phone.drawings()
    expect(own.map((d) => [d.id, d.image.size, d.image.type])).toEqual(['d1', 'd2', 'd3'].map((id) => [id, 1_500_000, 'image/png']))
    phone.close()
  })

  it('joins looks from before signing in, and passes on deletions', async () => {
    const { cookie, account } = await signIn()
    await sync(cookie, [change('there', '2026-01-01T00:00:00Z'), change('gone', '2026-01-01T00:00:00Z')])
    const s = await openStorage()
    await s.putLook(look('here'))
    await s.startAccount(account)
    await syncAll(s, online(cookie), noNews)
    expect((await s.looks()).map((l) => l.id).sort()).toEqual(['gone', 'here', 'there'])

    await sync(cookie, [change('gone', new Date().toISOString(), null)])
    await s.deleteLook('there')
    await syncAll(s, online(cookie), noNews)
    expect((await s.looks()).map((l) => l.id)).toEqual(['here'])
    const { body } = await sync(cookie)
    expect((body as SyncAnswer).changes.filter((c) => c.value).map((c) => c.id)).toEqual(['here'])
    s.close()
  })

  it('keeps a change made while sending', async () => {
    const { cookie, account } = await signIn()
    const s = await openStorage()
    await s.startAccount(account)
    await s.putLook(look('l1', 'Eins'))
    let first = true
    const slow = async (request: SyncRequest) => {
      const answer = await online(cookie)(request)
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
    expect((await sync(cookie)).body.changes).toMatchObject([{ value: { name: 'Zwei' } }])
    s.close()
  })

  it('waits without internet and after the session ended', async () => {
    const { cookie, account } = await signIn()
    const s = await openStorage()
    await s.startAccount(account)
    await s.putLook(look('l1'))
    const offline = () => Promise.reject(new Error('offline'))
    await expect(syncAll(s, offline, noNews)).rejects.toThrow()
    await s.markSignedOut()
    await syncAll(s, offline, noNews)
    expect(await s.waiting()).toHaveLength(1)
    await s.startAccount(account)
    await syncAll(s, online(cookie), noNews)
    expect(await s.waiting()).toEqual([])
    s.close()
  })

  it('puts a backup into the account too', async () => {
    const { cookie, account } = await signIn()
    const s = await openStorage()
    await s.startAccount(account)
    await s.putLook(look('old'))
    await syncAll(s, online(cookie), noNews)
    await s.replaceAll({ settings: {}, looks: [look('new')], drawings: [] })
    await syncAll(s, online(cookie), noNews)
    expect((await s.looks()).map((l) => l.id)).toEqual(['new'])
    expect((await s.get('account'))?.email).toBe('zoe@example.com')
    s.close()
  })
})
