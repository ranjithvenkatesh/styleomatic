import type { IncomingMessage, ServerResponse } from 'node:http'
import { check, type Feedback, type FeedbackProblem } from './check.ts'
import type { Issue } from './github.ts'

export interface Services {
  createIssue: (message: string) => Promise<Issue>
  sendMail: (feedback: Feedback, issue: Issue) => Promise<void>
  /** Must never receive anything a person typed in. */
  log: (line: string) => void
  /** Stops a flood of issues and emails. nginx also limits each visitor. */
  perDay: number
}

const MAX_BYTES = 16_384

async function readJson(request: IncomingMessage): Promise<unknown> {
  const parts: Buffer[] = []
  let size = 0
  for await (const part of request as AsyncIterable<Buffer>) {
    size += part.length
    if (size > MAX_BYTES) return undefined
    parts.push(part)
  }
  try {
    return JSON.parse(Buffer.concat(parts).toString('utf8'))
  } catch {
    return undefined
  }
}

/** Mail and network errors can quote the address, so only their code is logged. */
const reason = (error: unknown) => {
  const { code, responseCode } = error as { code?: unknown; responseCode?: unknown }
  return [code, responseCode].filter((v) => typeof v === 'string' || typeof v === 'number').join(' ') || 'unknown error'
}

export function createHandler({ createIssue, sendMail, log, perDay }: Services) {
  let day = ''
  let today = 0

  return async (request: IncomingMessage, response: ServerResponse) => {
    const answer = (status: number, body: object) => {
      response.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
      response.end(JSON.stringify(body))
    }
    const refuse = (status: number, problem: FeedbackProblem) => answer(status, { problem })

    // The app asks this first and shows the form only if there is an answer.
    if (request.method === 'GET' || request.method === 'HEAD') return answer(200, { ready: true })
    if (request.method !== 'POST') return refuse(405, 'failed')
    // A page on another site cannot send this type without asking first.
    if (!request.headers['content-type']?.startsWith('application/json')) return refuse(415, 'failed')

    const feedback = check(await readJson(request))
    if (typeof feedback === 'string') return refuse(422, feedback)

    const now = new Date().toISOString().slice(0, 10)
    if (now !== day) [day, today] = [now, 0]
    if (today >= perDay) {
      log('daily limit reached')
      return refuse(429, 'busy')
    }
    today++

    let issue: Issue
    try {
      issue = await createIssue(feedback.message)
    } catch (error) {
      log(`issue not created: ${error instanceof Error ? error.message : 'unknown error'}`)
      return refuse(502, 'failed')
    }
    let emailed = true
    try {
      await sendMail(feedback, issue)
    } catch (error) {
      emailed = false
      log(`issue ${issue.number}: email not sent (${reason(error)})`)
    }
    log(`issue ${issue.number} created`)
    answer(201, { ...issue, emailed })
  }
}
