import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import type { Entry } from './check.ts'
import type { Change, Kind, Link, Session } from './protocol.ts'

const DAY = 24 * 60 * 60 * 1000
export const LINK_DAYS = 7
export const SESSION_DAYS = 60
/** Room for looks and drawings in one account. */
const MAX_BYTES = 100 * 1024 * 1024
/** Roughly what one entry needs besides its contents. */
const OVERHEAD = 200
const ANSWER_BYTES = 3_000_000

/** One step per version. Never change or remove a released step. */
const UPGRADES = [
  `CREATE TABLE accounts (id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, password TEXT NOT NULL, created INTEGER NOT NULL, cursor INTEGER NOT NULL DEFAULT 0);
   CREATE TABLE sessions (token TEXT PRIMARY KEY, account TEXT NOT NULL REFERENCES accounts ON DELETE CASCADE, expires INTEGER NOT NULL);
   CREATE INDEX sessions_account ON sessions (account);
   CREATE TABLE links (token TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, reset INTEGER NOT NULL, expires INTEGER NOT NULL);
   CREATE TABLE entries (account TEXT NOT NULL REFERENCES accounts ON DELETE CASCADE, kind TEXT NOT NULL, id TEXT NOT NULL,
     cursor INTEGER NOT NULL, at TEXT NOT NULL, body TEXT, image BLOB, size INTEGER NOT NULL, PRIMARY KEY (account, kind, id));
   CREATE INDEX entries_cursor ON entries (account, cursor);`,
]

/** Only this is stored, so a stolen database signs nobody in. */
const hash = (token: string) => createHash('sha256').update(token).digest('hex')
const secret = () => randomBytes(32).toString('base64url')

function derive(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password.normalize('NFKC'), salt, 32, { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }, (error, key) =>
      error ? reject(error) : resolve(key),
    )
  })
}
async function lock(password: string): Promise<string> {
  const salt = randomBytes(16)
  return `${salt.toString('base64')}:${(await derive(password, salt)).toString('base64')}`
}
async function fits(password: string, stored: string): Promise<boolean> {
  const [salt, key] = stored.split(':').map((part) => Buffer.from(part, 'base64'))
  return timingSafeEqual(await derive(password, salt!), key!)
}
const NOBODY = `${Buffer.alloc(16).toString('base64')}:${Buffer.alloc(32).toString('base64')}`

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

export type SignedIn = Session & { token: string }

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
  /** Addresses of people who never finished signing up are gone after a week. */
  const tidy = () => {
    db.prepare('DELETE FROM links WHERE expires < ?').run(Date.now())
    db.prepare('DELETE FROM sessions WHERE expires < ?').run(Date.now())
  }

  const findLink = (token: string): Link | undefined => {
    const row = db.prepare('SELECT email, reset FROM links WHERE token = ? AND expires > ?').get(hash(token), Date.now()) as
      | { email: string; reset: number }
      | undefined
    return row && { email: row.email, reset: row.reset === 1 }
  }
  const startSession = (account: Session): SignedIn => {
    const token = secret()
    db.prepare('INSERT INTO sessions VALUES (?, ?, ?)').run(hash(token), account.id, Date.now() + SESSION_DAYS * DAY)
    return { ...account, token }
  }

  return {
    close: () => db.close(),
    tidy,
    hasAccount: (email: string) => accountOf(email) !== undefined,
    findLink,

    /** A link to create an account, or to choose a new password if there is one. It replaces the one before. */
    newLink(email: string): { token: string; reset: boolean } {
      const token = secret()
      const reset = accountOf(email) !== undefined
      db.prepare('INSERT OR REPLACE INTO links (token, email, reset, expires) VALUES (?, ?, ?, ?)').run(
        hash(token), email, Number(reset), Date.now() + LINK_DAYS * DAY,
      )
      return { token, reset }
    },

    /** Set the password and sign in. This uses up the link, and creates the account if there is none. */
    async useLink(token: string, password: string): Promise<SignedIn | undefined> {
      const locked = await lock(password)
      return together(() => {
        const link = findLink(token)
        if (!link) return undefined
        db.prepare('DELETE FROM links WHERE token = ?').run(hash(token))
        let account = accountOf(link.email)
        if (link.reset !== Boolean(account)) return undefined
        if (account) {
          db.prepare('UPDATE accounts SET password = ? WHERE id = ?').run(locked, account.id)
          // Whoever knew the old password is out.
          db.prepare('DELETE FROM sessions WHERE account = ?').run(account.id)
        } else {
          account = { id: randomUUID(), email: link.email }
          db.prepare('INSERT INTO accounts (id, email, password, created) VALUES (?, ?, ?, ?)').run(account.id, account.email, locked, Date.now())
        }
        return startSession(account)
      })
    },

    async signIn(email: string, password: string): Promise<SignedIn | undefined> {
      const row = db.prepare('SELECT id, email, password FROM accounts WHERE email = ?').get(email) as (Session & { password: string }) | undefined
      // An unknown address takes as long as a wrong password, so timing does not tell who has an account.
      const right = await fits(password, row?.password ?? NOBODY)
      // The account can be deleted or get a new password in the meantime.
      const now = db.prepare('SELECT password FROM accounts WHERE email = ?').get(email) as { password: string } | undefined
      return right && row && now?.password === row.password ? startSession({ id: row.id, email: row.email }) : undefined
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

    /** Looks, drawings, sessions and links go with it. */
    deleteAccount(account: string) {
      together(() => {
        db.prepare('DELETE FROM links WHERE email = (SELECT email FROM accounts WHERE id = ?)').run(account)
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
