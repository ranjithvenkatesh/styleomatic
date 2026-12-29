export interface Feedback {
  name: string
  email: string
  message: string
  /** The language of the app, for the email. */
  language: 'de' | 'en'
}

/** Why feedback was not accepted. The app has a text for each. */
export type FeedbackProblem = 'name' | 'email' | 'message' | 'contact' | 'busy' | 'failed'

export const LIMITS = { name: 40, email: 254, message: 2000 }

// The name goes into an email to an address nobody has checked. Without dots
// and slashes it cannot hold a link, so the form is no use for sending spam.
const NAME = /^[\p{L}\p{M}\p{N}'’_ -]+$/u
export const EMAIL = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[^\s@<>()[\]\\,;:".]+$/
const CONTACT = /[^\s@]+@[^\s@]+\.\p{L}{2,}|(?:\+|\b0)[\d /()-]{7,}\d/u
// Control characters, and the ones that make text run backwards.
const UNSAFE = /[^\P{Cc}\n\t]|[\u202a-\u202e\u2066-\u2069]/gu

/** Returns the cleaned feedback, or what is wrong with it. */
export function check(input: unknown): Feedback | FeedbackProblem {
  const raw = (input ?? {}) as Record<string, unknown>
  const field = (key: 'name' | 'email' | 'message') => {
    const value = raw[key]
    return typeof value === 'string' ? value.replace(/\r\n?/g, '\n').replace(UNSAFE, '').trim() : ''
  }
  const feedback: Feedback = {
    name: field('name'),
    email: field('email'),
    message: field('message'),
    language: raw.language === 'en' ? 'en' : 'de',
  }
  if (feedback.name.length > LIMITS.name || !NAME.test(feedback.name)) return 'name'
  if (feedback.email.length > LIMITS.email || !EMAIL.test(feedback.email)) return 'email'
  if (!feedback.message || feedback.message.length > LIMITS.message) return 'message'
  // The issue is public, so keep addresses and phone numbers out of it.
  if (CONTACT.test(feedback.message)) return 'contact'
  return feedback
}
