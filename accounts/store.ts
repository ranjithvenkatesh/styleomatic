import { createHash, randomBytes, randomInt, randomUUID } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import type { Entry } from './check.ts'
import { CODE_DIGITS, type Change, type Kind, type Session } from './protocol.ts'

const MINUTE = 60_000
const DAY = 24 * 60 * MINUTE
export const CODE_MINUTES = 15
const CODES_PER_HOUR = 5
const TRIES = 5
export const SESSION_DAYS = 180
/** Room for looks and drawings in one account. */
const MAX_BYTES = 100 * 1024 * 1024
/** Roughly what one entry needs besides its contents. */
const OVERHEAD = 200
const ANSWER_BYTES = 3_000_000

/** One step per version. Never change or remove a released step. */
const UPGRADES = [
  `CREATE TABLE accounts (id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, created INTEGER NOT NULL, cursor INTEGER NOT NULL DEFAULT 0);
   CREATE TABLE sessions (token TEXT PRIMARY KEY, account TEXT NOT NULL REFERENCES accounts ON DELETE CASCADE, expires INTEGER NOT NULL);
   CREATE INDEX sessions_account ON sessions (account);
   CREATE TABLE codes (request TEXT PRIMARY KEY, email TEXT NOT NULL, code TEXT NOT NULL, register INTEGER NOT NULL,
     tries INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL);
   CREATE TABLE entries (account TEXT NOT NULL REFERENCES accounts ON DELETE CASCADE, kind TEXT NOT NULL, id TEXT NOT NULL,
     cursor INTEGER NOT NULL, at TEXT NOT NULL, body TEXT, image BLOB, size INTEGER NOT NULL, PRIMARY KEY (account, kind, id));
   CREATE INDEX entries_cursor ON entries (account, cursor);`,
]

/** Only this is stored, so a stolen database signs nobody in. */
const hash = (...parts: string[]) => createHash('sha256').update(parts.join(':')).digest('hex')
const secret = () => randomBytes(32).toString('base64url')

interface Row {
  kind: Kind
  id: string
  cursor: number
  at: string
  body: string | null
  image: Uint8Array | null
}

const toChange = ({ kind, id, at, body, image }: Row): Change => ({
  kind, id, at,
  value: body === null ? null : JSON.parse(body),
  ...(image && { image: Buffer.from(image).toString('base64') }),
})

export type Store = ReturnType<typeof openStore>

export function openStore(path: string) {
  const db = new DatabaseSync(path)
  // secure_delete overwrites deleted data instead of only marking it as free.
  db.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = FULL; PRAGMA foreign_keys = ON; PRAGMA secure_delete = ON; PRAGMA busy_timeout = 5000')

  function together<T>(work: () => T): T {
    db.exec('BEGIN IMMEDIATE')
    try {
      const result = work()
      db.exec('COMMIT')
      return result
    } catch (error) {
      db.exec('ROLLBACK')
      throw error
    }
  }

  const { user_version: version } = db.prepare('PRAGMA user_version').get() as { user_version: number }
  if (version > UPGRADES.length) throw new Error('The database was made by a newer version')
  UPGRADES.slice(version).forEach((step, i) => together(() => db.exec(`${step} PRAGMA user_version = ${version + i + 1}`)))

  const accountOf = (email: string) => db.prepare('SELECT id, email FROM accounts WHERE email = ?').get(email) as Session | undefined
  /** Addresses of people who never finished signing up are gone after an hour. */
  const tidy = () => {
    db.prepare('DELETE FROM codes WHERE created < ?').run(Date.now() - 60 * MINUTE)
    db.prepare('DELETE FROM sessions WHERE expires < ?').run(Date.now())
  }

  return {
    close: () => db.close(),
    tidy,
    hasAccount: (email: string) => accountOf(email) !== undefined,

    /** A code to send by email, or nothing if this address got too many already. */
    newCode(email: string, register: boolean): { request: string; code: string } | undefined {
      tidy()
      const { n } = db.prepare('SELECT count(*) AS n FROM codes WHERE email = ?').get(email) as { n: number }
      if (n >= CODES_PER_HOUR) return undefined
      const request = secret()
      const code = String(randomInt(10 ** CODE_DIGITS)).padStart(CODE_DIGITS, '0')
      db.prepare('INSERT INTO codes (request, email, code, register, created) VALUES (?, ?, ?, ?, ?)').run(
        hash(request), email, hash(request, code), Number(register), Date.now(),
      )
      return { request, code }
    },

    /** Swap a code for a session. This also creates the account if the code was for that. */
    useCode(request: string, code: string): (Session & { token: string }) | 'code' | 'expired' {
      return together(() => {
        const key = hash(request)
        const row = db.prepare('SELECT * FROM codes WHERE request = ?').get(key) as
          | { email: string; code: string; register: number; tries: number; created: number }
          | undefined
        if (!row || row.tries >= TRIES || row.created < Date.now() - CODE_MINUTES * MINUTE) return 'expired'
        const right = row.code === hash(request, code)
        // A used code stays until it is an hour old, because it counts towards the limit.
        db.prepare('UPDATE codes SET tries = ? WHERE request = ?').run(right ? TRIES : row.tries + 1, key)
        if (!right) return 'code'
        let account = accountOf(row.email)
        if (!account) {
          // Nobody signs up without the page that has the note about parents.
          if (!row.register) return 'code'
          account = { id: randomUUID(), email: row.email }
          db.prepare('INSERT INTO accounts (id, email, created) VALUES (?, ?, ?)').run(account.id, account.email, Date.now())
        }
        const token = secret()
        db.prepare('INSERT INTO sessions VALUES (?, ?, ?)').run(hash(token), account.id, Date.now() + SESSION_DAYS * DAY)
        return { id: account.id, email: account.email, token }
      })
    },

    /** The account of a session. `renewed` is true about once a day, when the session was made longer. */
    session(token: string): { account: string; renewed: boolean } | undefined {
      const row = db.prepare('SELECT account, expires FROM sessions WHERE token = ? AND expires > ?').get(hash(token), Date.now()) as
        | { account: string; expires: number }
        | undefined
      if (!row) return undefined
      const renewed = row.expires < Date.now() + (SESSION_DAYS - 1) * DAY
      if (renewed) db.prepare('UPDATE sessions SET expires = ? WHERE token = ?').run(Date.now() + SESSION_DAYS * DAY, hash(token))
      return { account: row.account, renewed }
    },
    endSession: (token: string) => void db.prepare('DELETE FROM sessions WHERE token = ?').run(hash(token)),

    /** Looks, drawings, sessions and codes go with it. */
    deleteAccount(account: string) {
      together(() => {
        db.prepare('DELETE FROM codes WHERE email = (SELECT email FROM accounts WHERE id = ?)').run(account)
        db.prepare('DELETE FROM accounts WHERE id = ?').run(account)
      })
      // Until now the old data is also in the log file next to the database.
      db.exec('PRAGMA wal_checkpoint(TRUNCATE)')
    },

    /** Store changes and return what the app has not seen. Nothing is stored if the account is full. */
    sync(account: string, since: number, entries: Entry[]): { changes: Change[]; cursor: number; more: boolean } | 'full' {
      const now = new Date().toISOString()
      /** What this answer does not have to repeat. */
      const known = new Set<string>()
      const newer: Change[] = []
      const FULL = new Error('full')
      try {
        together(() => {
          let grows = false
          for (const { kind, id, at: said, body, image } of entries) {
            // A clock that is ahead must not win for ever.
            const at = said > now ? now : said
            const old = db.prepare('SELECT * FROM entries WHERE account = ? AND kind = ? AND id = ?').get(account, kind, id) as unknown as Row | undefined
            known.add(`${kind}/${id}`)
            if (old && old.at >= at) {
              newer.push(toChange(old))
              continue
            }
            grows ||= body !== null
            const { cursor } = db.prepare('UPDATE accounts SET cursor = cursor + 1 WHERE id = ? RETURNING cursor').get(account) as { cursor: number }
            db.prepare('INSERT OR REPLACE INTO entries (account, kind, id, cursor, at, body, image, size) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(
              account, kind, id, cursor, at, body, image, OVERHEAD + (body ? Buffer.byteLength(body) : 0) + (image?.length ?? 0),
            )
          }
          if (!grows) return
          const { used } = db.prepare('SELECT sum(size) AS used FROM entries WHERE account = ?').get(account) as { used: number }
          if (used > MAX_BYTES) throw FULL
        })
      } catch (error) {
        if (error === FULL) return 'full'
        throw error
      }

      const { cursor: last } = db.prepare('SELECT cursor FROM accounts WHERE id = ?').get(account) as { cursor: number }
      // Ahead of the server only after an old copy of the database was put back: then start over.
      let cursor = since > last ? 0 : since
      const changes = newer
      let size = 0
      for (const row of db.prepare('SELECT * FROM entries WHERE account = ? AND cursor > ? ORDER BY cursor').iterate(account, cursor)) {
        const entry = row as unknown as Row
        if (!known.has(`${entry.kind}/${entry.id}`)) {
          size += (entry.body?.length ?? 0) + (entry.image?.length ?? 0)
          if (size > ANSWER_BYTES && changes.length > newer.length) return { changes, cursor, more: true }
          changes.push(toChange(entry))
        }
        cursor = entry.cursor
      }
      return { changes, cursor, more: false }
    },
  }
}
