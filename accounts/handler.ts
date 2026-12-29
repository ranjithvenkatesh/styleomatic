import type { IncomingMessage, ServerResponse } from 'node:http'
import { readJson, reason } from '../feedback/http.ts'
import { isObject } from '../src/domain/read.ts'
import { readCodeRequest, readSync } from './check.ts'
import type { AccountProblem, CodeRequest } from './protocol.ts'
import { SESSION_DAYS, type Store } from './store.ts'

export interface Services {
  store: Store
  /** Without a code the email says that there is no account. */
  sendMail: (request: CodeRequest, code: string | undefined) => Promise<void>
  /** Must never receive an email address, a code or anything a person made. */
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

const tokenOf = (request: IncomingMessage) =>
  request.headers.cookie?.split(/; */).find((c) => c.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1) ?? ''

export function createHandler({ store, sendMail, log, mailsPerDay }: Services) {
  let day = ''
  let today = 0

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
    const session = () => store.session(tokenOf(request))

    const routes: Record<string, () => unknown> = {
      // The app asks this first and offers accounts only if there is an answer.
      'GET /': () => answer(200, { ready: true }),

      async 'POST /code'() {
        const wanted = readCodeRequest(await readJson(request, 4096))
        if (!wanted) return refuse(422, 'email')
        const now = new Date().toISOString().slice(0, 10)
        if (now !== day) [day, today] = [now, 0]
        if (today >= mailsPerDay) {
          log('daily limit of emails reached')
          return refuse(429, 'busy')
        }
        const made = store.newCode(wanted.email, wanted.register)
        if (!made) return refuse(429, 'busy')
        today++
        // The app gets the same answer with and without an account, so nobody can look up who has one.
        const known = wanted.register || store.hasAccount(wanted.email)
        try {
          await sendMail(wanted, known ? made.code : undefined)
        } catch (error) {
          log(`email not sent (${reason(error)})`)
          return refuse(502, 'failed')
        }
        answer(202, { request: made.request })
      },

      async 'POST /session'() {
        const input = await readJson(request, 4096)
        if (!isObject(input) || typeof input.request !== 'string' || typeof input.code !== 'string') return refuse(422, 'code')
        const result = store.useCode(input.request, input.code.replace(/\D/g, ''))
        if (typeof result === 'string') return refuse(422, result)
        const { token, ...account } = result
        answer(201, account, cookie(token, SESSION_DAYS))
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
        // The account can be deleted while the request is still arriving.
        if (!session()) return refuse(401, 'signedOut')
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
