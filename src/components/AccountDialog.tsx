import { useState, type FormEvent } from 'react'
import { PASSWORD, type Session } from '../../accounts/protocol.ts'
import { LIMITS } from '../../feedback/check.ts'
import { AccountError, requestLink, signIn } from '../account.ts'
import { language, text } from '../text.ts'
import { Dialog } from './Dialog.tsx'

type Step = 'signIn' | 'register' | 'forgot' | 'sent'

interface Props {
  start: 'signIn' | 'register'
  /** Set to sign in again to the account that is already on this device. */
  email?: string | undefined
  onSignedIn: (session: Session) => void
  onClose: () => void
}

/** Sign in, or get an email with a link to create an account or to choose a new password. */
export function AccountDialog({ start, email: fixed, onSignedIn, onClose }: Props) {
  const [step, setStep] = useState<Step>(start)
  const [email, setEmail] = useState(fixed ?? '')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string>()

  const show = (next: Step) => {
    setStep(next)
    setPassword('')
    setProblem(undefined)
  }
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setProblem(undefined)
    try {
      if (step === 'signIn') {
        onSignedIn(await signIn(email, password))
        onClose()
      } else {
        await requestLink({ email, language })
        show('sent')
      }
    } catch (error) {
      setProblem(text.account.problems[error instanceof AccountError ? error.problem : 'failed'])
    } finally {
      setBusy(false)
    }
  }

  if (step === 'sent')
    return (
      <Dialog title={text.account.sentTitle} onClose={onClose}>
        <div className="form">
          <p role="status">{text.account.sent(email.trim())}</p>
          <p className="hint">{text.account.sentHint}</p>
          <button type="button" className="primary" onClick={() => show('signIn')}>
            {text.account.signIn}
          </button>
          <button type="button" className="quiet" onClick={onClose}>
            {text.close}
          </button>
        </div>
      </Dialog>
    )

  const title = { signIn: text.account.signIn, register: text.account.register, forgot: text.account.newPassword }[step]
  return (
    <Dialog title={title} onClose={onClose}>
      <form className="form" onSubmit={(e) => void submit(e)}>
        <label className="field">
          <span>{text.account.email}</span>
          <input
            type="email"
            required
            readOnly={fixed !== undefined}
            value={email}
            maxLength={LIMITS.email}
            autoComplete={step === 'signIn' ? 'username' : 'email'}
            {...(step !== 'signIn' && { 'aria-describedby': 'account-email' })}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        {step === 'signIn' ? (
          <label className="field">
            <span>{text.account.password}</span>
            <input
              type="password"
              required
              value={password}
              maxLength={PASSWORD.max}
              autoComplete="current-password"
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
        ) : (
          <p className="hint" id="account-email">
            {step === 'register' ? text.account.emailHint : text.account.forgotHint}
          </p>
        )}
        {step === 'register' && <ParentsNote />}
        <p role="alert">{problem}</p>
        <button type="submit" className="primary" disabled={busy} {...(step === 'register' && { 'aria-describedby': 'account-parents' })}>
          {busy ? text.account.working : step === 'signIn' ? text.account.signIn : text.account.sendLink}
        </button>
        {step === 'signIn' && (
          <button type="button" className="quiet" onClick={() => show('forgot')}>
            {text.account.forgot}
          </button>
        )}
        <button type="button" className="quiet" onClick={onClose}>
          {text.cancel}
        </button>
      </form>
    </Dialog>
  )
}

/** Shown wherever an account can be created. */
export function ParentsNote() {
  return (
    <>
      <p className="notice" id="account-parents">
        {text.account.parents}
      </p>
      <p className="hint">{text.account.stored}</p>
    </>
  )
}
