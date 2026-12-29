import { useState, type FormEvent } from 'react'
import { LIMITS } from '../../feedback/check.ts'
import { FeedbackError, sendFeedback, type Sent } from '../feedback.ts'
import { language, text } from '../text.ts'
import { Dialog } from './Dialog.tsx'

export function FeedbackDialog({ onClose }: { onClose: () => void }) {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')
  const [sending, setSending] = useState(false)
  const [problem, setProblem] = useState<string>()
  const [sent, setSent] = useState<Sent>()

  const send = async (event: FormEvent) => {
    event.preventDefault()
    setSending(true)
    setProblem(undefined)
    try {
      setSent(await sendFeedback({ name, email, message, language }))
    } catch (error) {
      setProblem((error instanceof FeedbackError && text.feedback.problems[error.problem]) || text.feedback.problems.failed)
    } finally {
      setSending(false)
    }
  }

  if (sent)
    return (
      <Dialog title={text.feedback.thanks} onClose={onClose}>
        <div className="form">
          <p role="status">{sent.emailed ? text.feedback.emailed(email.trim()) : text.feedback.notEmailed}</p>
          <p className="issue-link">
            <a href={sent.url} target="_blank" rel="noreferrer">
              {text.feedback.link(sent.number)}
            </a>
          </p>
          <button type="button" className="primary" onClick={onClose}>
            {text.close}
          </button>
        </div>
      </Dialog>
    )

  return (
    <Dialog title={text.feedback.title} onClose={onClose}>
      <form className="form" onSubmit={(e) => void send(e)}>
        <label className="field">
          <span>{text.feedback.name}</span>
          <input
            type="text"
            required
            value={name}
            maxLength={LIMITS.name}
            autoComplete="given-name"
            aria-describedby="feedback-name"
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <p className="hint" id="feedback-name">
          {text.feedback.nameHint}
        </p>
        <label className="field">
          <span>{text.feedback.email}</span>
          <input
            type="email"
            required
            value={email}
            maxLength={LIMITS.email}
            autoComplete="email"
            aria-describedby="feedback-email"
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <p className="hint" id="feedback-email">
          {text.feedback.emailHint}
        </p>
        <label className="field">
          <span>{text.feedback.message}</span>
          <textarea
            required
            value={message}
            maxLength={LIMITS.message}
            aria-describedby="feedback-message"
            onChange={(e) => setMessage(e.target.value)}
          />
        </label>
        <p id="feedback-message">{text.feedback.public}</p>
        <p role="alert">{problem}</p>
        <button type="submit" className="primary" disabled={sending}>
          {sending ? text.feedback.sending : text.feedback.send}
        </button>
        <button type="button" className="quiet" onClick={onClose}>
          {text.cancel}
        </button>
      </form>
    </Dialog>
  )
}
