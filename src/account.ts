import type { AccountProblem, CodeRequest, Session, SyncAnswer, SyncRequest } from '../accounts/protocol.ts'

const address = `${import.meta.env.BASE_URL}account/`

export class AccountError extends Error {
  readonly problem: AccountProblem
  constructor(problem: AccountProblem) {
    super(problem)
    this.problem = problem
  }
}

async function call<T>(method: 'POST' | 'DELETE', path: string, body?: object): Promise<T> {
  let response: Response
  try {
    response = await fetch(address + path, {
      method,
      ...(body && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
    })
    if (response.ok) return (await response.json()) as T
  } catch {
    throw new AccountError('failed')
  }
  // nginx answers too many tries itself, without a problem in the answer.
  if (response.status === 429) throw new AccountError('busy')
  const answer = (await response.json().catch(() => ({}))) as { problem?: AccountProblem }
  throw new AccountError(answer.problem ?? 'failed')
}

/** The service is optional and needs internet, so accounts are offered only if it answers. */
export async function accountsReady(): Promise<boolean> {
  try {
    const response = await fetch(address, { cache: 'no-store' })
    return response.ok && (await response.json()).ready === true
  } catch {
    return false
  }
}

export const requestCode = (wanted: CodeRequest) => call<{ request: string }>('POST', 'code', wanted)
export const openSession = (request: string, code: string) => call<Session>('POST', 'session', { request, code })
export const endSession = () => call<object>('DELETE', 'session')
export const deleteAccount = () => call<object>('DELETE', '')
export const exchange = (changes: SyncRequest) => call<SyncAnswer>('POST', 'sync', changes)
