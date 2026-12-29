import type { Language } from '../src/domain/types.ts'

/** What the app and the account service say to each other. */

export type Kind = 'look' | 'drawing' | 'avatar'

/** One look, one drawing or the avatar. The newest change wins. */
export interface Change {
  kind: Kind
  id: string
  /** When it was changed, by the clock of the service. */
  at: string
  /** Null when it was deleted. */
  value: object | null
  /** The picture of a drawing, as base64. */
  image?: string
}

export interface LinkRequest {
  email: string
  language: Language
}

/** What a link from an email is for. */
export interface Link {
  email: string
  /** True to choose a new password, false to create an account. */
  reset: boolean
}

export interface Session {
  id: string
  email: string
}

export interface SyncRequest {
  /** The account the app thinks it is signed in to. Another window may have changed that. */
  account: string
  /** The app has seen every change up to this number. */
  since: number
  changes: Change[]
}

export interface SyncAnswer {
  changes: Change[]
  cursor: number
  /** Ask again: not everything fitted into this answer. */
  more: boolean
  now: string
}

/** Why something was refused. The app has a text for each. */
export type AccountProblem = 'email' | 'password' | 'wrong' | 'link' | 'busy' | 'full' | 'signedOut' | 'failed'

export const PASSWORD = { min: 10, max: 200 }
export const MAX_CHANGES = 500
/** The largest PNG a canvas of 800 x 1720 can become is 5.5 MB. */
export const MAX_IMAGE = 6_000_000
/** The app puts at most this much in one request, or a single large drawing. */
export const BATCH_CHARACTERS = 3_000_000
