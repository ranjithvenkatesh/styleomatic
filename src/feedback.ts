import type { Feedback, FeedbackProblem } from '../feedback/check.ts'

const address = `${import.meta.env.BASE_URL}feedback`

export interface Sent {
  number: number
  url: string
  /** The issue exists, but the email with its link may still have failed. */
  emailed: boolean
}

export class FeedbackError extends Error {
  constructor(readonly problem: FeedbackProblem) {
    super(problem)
  }
}

/** The service is optional and needs internet, so the form appears only if it answers. */
export async function feedbackReady(): Promise<boolean> {
  try {
    const response = await fetch(address, { cache: 'no-store' })
    return response.ok && (await response.json()).ready === true
  } catch {
    return false
  }
}

export async function sendFeedback(feedback: Feedback): Promise<Sent> {
  const response = await fetch(address, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(feedback),
  })
  if (response.status === 201) return response.json()
  // nginx answers too many tries itself, without a problem in the answer.
  if (response.status === 429) throw new FeedbackError('busy')
  const { problem } = await response.json()
  throw new FeedbackError(problem)
}
