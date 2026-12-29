import { useEffect, useState, type FormEvent } from 'react'
import { PASSWORD, type Link } from '../../accounts/protocol.ts'
import { AccountError, checkLink, redeemLink } from '../account.ts'
import { ParentsNote } from '../components/AccountDialog.tsx'
import { go } from '../route.ts'
import type { Studio } from '../studio.ts'
import { text } from '../text.ts'

const problemOf = (error: unknown) => text.account.problems[error instanceof AccountError ? error.problem : 'failed']

/** Opened from an email: choose a password for a new or an existing account. */
export function LinkScreen({ studio, token }: { studio: Studio; token: string }) {
  const [link, setLink] = useState<Link>()
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string>()

  useEffect(() => {
    let active = true
    checkLink(token).then(
      (found) => active && setLink(found),
      (error: unknown) => active && setProblem(problemOf(error)),
    )
    return () => {
      active = false
    }
  }, [token])

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setProblem(undefined)
    try {
      await studio.signIn(await redeemLink(token, password))
      // The link is used up, so the back button should not lead to it.
      go('start', true)
    } catch (error) {
      setProblem(problemOf(error))
      setBusy(false)
    }
  }

  // The looks on this device belong to somebody else's account.
  const other = link && studio.account && studio.account.email !== link.email ? studio.account.email : undefined

  return (
    <main className="screen page settings-screen">
      <header className="bar">
        <h1>{!link ? text.account.title : link.reset ? text.account.newPassword : text.account.register}</h1>
      </header>
      <section>
        {!link || other ? (
          <>
            <p role={problem ? 'alert' : 'status'}>{problem ?? (other ? text.account.otherAccount(other) : text.loading)}</p>
            {(problem || other) && (
              <button type="button" className="primary" onClick={() => go(other ? 'settings' : 'start', !other)}>
                {other ? text.settings.title : text.account.toApp}
              </button>
            )}
          </>
        ) : (
          <form className="form" onSubmit={(e) => void submit(e)}>
            <label className="field">
              <span>{text.account.email}</span>
              <input type="email" readOnly value={link.email} autoComplete="username" />
            </label>
            <label className="field">
              <span>{text.account.password}</span>
              <input
                type="password"
                required
                value={password}
                minLength={PASSWORD.min}
                maxLength={PASSWORD.max}
                autoComplete="new-password"
                aria-describedby="account-password"
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
            <p className="hint" id="account-password">
              {text.account.passwordHint(PASSWORD.min)}
            </p>
            {!link.reset && <ParentsNote />}
            <p role="alert">{problem}</p>
            <button type="submit" className="primary" disabled={busy} {...(!link.reset && { 'aria-describedby': 'account-parents' })}>
              {busy ? text.account.working : link.reset ? text.account.savePassword : text.account.register}
            </button>
          </form>
        )}
      </section>
    </main>
  )
}
