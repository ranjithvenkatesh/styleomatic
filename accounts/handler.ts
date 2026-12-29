import type { IncomingMessage, ServerResponse } from 'node:http'
import { readJson, reason } from '../feedback/http.ts'
import { isObject } from '../src/domain/read.ts'
import { readLinkRequest, readSync } from './check.ts'
import { PASSWORD, type AccountProblem, type LinkRequest } from './protocol.ts'
import { SESSION_DAYS, type SignedIn, type Store } from './store.ts'
import { Throttle } from './throttle.ts'

export interface Services {
  store: Store
  /** `reset` says if the link is for a new password or for a new account. */
  sendMail: (request: LinkRequest, link: { token: string; reset: boolean }) => Promise<void>
  /** Must never receive an email address, a link or anything a person made. */
  log: (line: string) => void
  /** Stops a flood of emails. nginx also limits each visitor. */
  mailsPerDay: number
}

const COOKIE = 'styleomatic_account'
/** One batch of changes with a large drawing in it. */
const MAX_SYNC = 9_000_000

// Scripts cannot read this cookie, and other sites cannot make the browser send it.
// nginx changes the path to the app's path.
const cookie = (token: string, days: number) =>
  `${COOKIE}=${token}; Path=/; Max-Age=${days * 24 * 60 * 60}; HttpOnly; Secure; SameSite=Strict`

/** Caddy fills this in. It is only kept in memory. */
const visitorOf = (request: IncomingMessage) => String(request.headers['x-forwarded-for'] ?? '')

const isPassword = (v: unknown, min: number): v is string => typeof v === 'string' && v.length >= min && v.length <= PASSWORD.max

const tokenOf = (request: IncomingMessage) =>
  request.headers.cookie?.split(/; */).find((c) => c.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1) ?? ''

export function createHandler({ store, sendMail, log, mailsPerDay }: Services) {
  let day = ''
  let today = 0
  const HOUR = 60 * 60 * 1000
  const wrongForAccount = new Throttle(10, HOUR / 4)
  const wrongFromVisitor = new Throttle(50, HOUR / 4)
  // Each email counts, so nobody can fill someone's mailbox from here.
  const mailsTo = new Throttle(3, HOUR)
  const mailsFrom = new Throttle(20, HOUR)

  return async (request: IncomingMessage, response: ServerResponse) => {
    const answer = (status: number, body: object, setCookie?: string) => {
      response.writeHead(status, {
        'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...(setCookie && { 'Set-Cookie': setCookie }),
      })
      response.end(JSON.stringify(body))
    }
    const refuse = (status: number, problem: AccountProblem) => {
      // Take in the rest, so the answer arrives even if the app is still sending.
      request.resume()
      answer(status, { problem })
    }
    const welcome = ({ token, ...account }: SignedIn) => answer(201, account, cookie(token, SESSION_DAYS))
    const visitor = visitorOf(request)
    const session = () => store.session(tokenOf(request))

    const routes: Record<string, () => unknown> = {
      // The app asks this first and offers accounts only if there is an answer.
      'GET /': () => answer(200, { ready: true }),

      async 'POST /email-link'() {
        const wanted = readLinkRequest(await readJson(request, 4096))
        if (!wanted) return refuse(422, 'email')
        const now = new Date().toISOString().slice(0, 10)
        if (now !== day) [day, today] = [now, 0]
        if (today >= mailsPerDay) {
          log('daily limit of emails reached')
          return refuse(429, 'busy')
        }
        if (mailsTo.full(wanted.email) || mailsFrom.full(visitor)) return refuse(429, 'busy')
        mailsTo.count(wanted.email)
        mailsFrom.count(visitor)
        today++
        try {
          await sendMail(wanted, store.newLink(wanted.email))
        } catch (error) {
          log(`email not sent (${reason(error)})`)
          return refuse(502, 'failed')
        }
        // The same answer with and without an account, so nobody can look up who has one.
        answer(202, {})
      },

      /** What a link is for. Looking does not use it up. */
      async 'POST /link'() {
        const input = await readJson(request, 4096)
        const link = isObject(input) && typeof input.token === 'string' && store.findLink(input.token)
        if (!link) return refuse(422, 'link')
        answer(200, link)
      },

      async 'POST /link/use'() {
        const input = await readJson(request, 4096)
        if (!isObject(input) || typeof input.token !== 'string' || !store.findLink(input.token)) return refuse(422, 'link')
        if (!isPassword(input.password, PASSWORD.min)) return refuse(422, 'password')
        const done = await store.useLink(input.token, input.password)
        if (!done) return refuse(422, 'link')
        welcome(done)
      },

      async 'POST /session'() {
        const input = await readJson(request, 4096)
        const wanted = readLinkRequest(input)
        if (!wanted || !isObject(input) || !isPassword(input.password, 1)) return refuse(422, 'wrong')
        const account = `${visitor} ${wanted.email}`
        if (wrongForAccount.full(account) || wrongFromVisitor.full(visitor)) return refuse(429, 'busy')
        // Counted before the slow check, so many tries at once do not slip through.
        wrongForAccount.count(account)
        wrongFromVisitor.count(visitor)
        const done = await store.signIn(wanted.email, input.password)
        if (!done) return refuse(422, 'wrong')
        wrongForAccount.clear(account)
        wrongFromVisitor.takeBack(visitor)
        welcome(done)
      },

      'DELETE /session'() {
        store.endSession(tokenOf(request))
        answer(200, {}, cookie('', 0))
      },

      async 'POST /sync'() {
        // Checked before reading, so a stranger cannot make the service read much.
        const current = session()
        if (!current) return refuse(401, 'signedOut')
        const input = await readJson(request, MAX_SYNC)
        let wanted
        try {
          wanted = readSync(input)
        } catch {
          log('changes refused: not valid')
          return refuse(422, 'failed')
        }
        // The account can be deleted while the request is still arriving, or the app is signed in to another one.
        if (!session() || wanted.account !== current.account) return refuse(401, 'signedOut')
        const result = store.sync(current.account, wanted.since, wanted.entries)
        if (result === 'full') return refuse(413, 'full')
        answer(200, { ...result, now: new Date().toISOString() }, current.renewed ? cookie(tokenOf(request), SESSION_DAYS) : undefined)
      },

      'DELETE /'() {
        const current = session()
        if (!current) return refuse(401, 'signedOut')
        store.deleteAccount(current.account)
        log('account deleted')
        answer(200, {}, cookie('', 0))
      },
    }

    const route = `${request.method === 'HEAD' ? 'GET' : request.method} ${request.url}`
    if (!Object.hasOwn(routes, route)) return refuse(404, 'failed')
    // A page on another site cannot send this type without asking first.
    if (request.method === 'POST' && !request.headers['content-type']?.startsWith('application/json')) return refuse(415, 'failed')
    try {
      await routes[route]!()
    } catch (error) {
      log(`${route} failed (${reason(error)})`)
      if (response.headersSent) response.destroy()
      else refuse(500, 'failed')
    }
  }
}
