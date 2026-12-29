import type { AccountProblem, Link, LinkRequest, Session, SyncAnswer, SyncRequest } from '../accounts/protocol.ts'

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
  // The first screen asks too, and the app has to open quietly without internet.
  if (!navigator.onLine) return false
  try {
    const response = await fetch(address, { cache: 'no-store' })
    return response.ok && (await response.json()).ready === true
  } catch {
    return false
  }
}

export const requestLink = (wanted: LinkRequest) => call<object>('POST', 'email-link', wanted)
export const checkLink = (token: string) => call<Link>('POST', 'link', { token })
export const redeemLink = (token: string, password: string) => call<Session>('POST', 'link/use', { token, password })
export const signIn = (email: string, password: string) => call<Session>('POST', 'session', { email, password })
export const endSession = () => call<object>('DELETE', 'session')
export const deleteAccount = () => call<object>('DELETE', '')
export const exchange = (changes: SyncRequest) => call<SyncAnswer>('POST', 'sync', changes)
