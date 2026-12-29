import { useState, type FormEvent } from 'react'
import { CODE_DIGITS, type Session } from '../../accounts/protocol.ts'
import { LIMITS } from '../../feedback/check.ts'
import { AccountError, openSession, requestCode } from '../account.ts'
import { language, text } from '../text.ts'
import { Dialog } from './Dialog.tsx'

interface Props {
  /** True to create an account, false to sign in. */
  register?: boolean
  /** Set to sign in again to the account that is already on this device. */
  email?: string | undefined
  onSignedIn: (session: Session) => void
  onClose: () => void
}

/** Ask for the email address, then for the code that was sent there. */
export function AccountDialog({ register = false, email: fixed, onSignedIn, onClose }: Props) {
  const [email, setEmail] = useState(fixed ?? '')
  const [request, setRequest] = useState<string>()
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string>()

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setProblem(undefined)
    try {
      if (request) {
        onSignedIn(await openSession(request, code))
        onClose()
      } else setRequest((await requestCode({ email, language, register })).request)
    } catch (error) {
      setProblem(text.account.problems[error instanceof AccountError ? error.problem : 'failed'])
    } finally {
      setBusy(false)
    }
  }

  const title = request ? text.account.codeTitle : register ? text.account.register : text.account.signIn
  return (
    <Dialog title={title} onClose={onClose}>
      <form className="form" onSubmit={(e) => void submit(e)}>
        {request ? (
          <>
            <p role="status">{text.account.codeSent(email.trim())}</p>
            <label className="field">
              <span>{text.account.code}</span>
              <input
                key="code"
                type="text"
                required
                autoFocus
                value={code}
                // Room for the space in the email.
                maxLength={CODE_DIGITS + 4}
                inputMode="numeric"
                autoComplete="one-time-code"
                onChange={(e) => setCode(e.target.value)}
              />
            </label>
          </>
        ) : (
          <>
            <label className="field">
              <span>{text.account.email}</span>
              <input
                key="email"
                type="email"
                required
                readOnly={fixed !== undefined}
                value={email}
                maxLength={LIMITS.email}
                autoComplete="email"
                aria-describedby="account-email"
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
            <p className="hint" id="account-email">
              {text.account.emailHint}
            </p>
            {register && (
              <>
                <p className="notice" id="account-parents">
                  {text.account.parents}
                </p>
                <p className="hint">{text.account.stored}</p>
              </>
            )}
          </>
        )}
        <p role="alert">{problem}</p>
        <button type="submit" className="primary" disabled={busy} {...(register && !request && { 'aria-describedby': 'account-parents' })}>
          {busy ? text.account.working : request ? (register ? text.account.register : text.account.signIn) : text.account.sendCode}
        </button>
        {request && (
          <button
            type="button"
            className="quiet"
            onClick={() => {
              setRequest(undefined)
              setCode('')
              setProblem(undefined)
            }}
          >
            {text.account.sendAgain}
          </button>
        )}
        <button type="button" className="quiet" onClick={onClose}>
          {text.cancel}
        </button>
      </form>
    </Dialog>
  )
}
