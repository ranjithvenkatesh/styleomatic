export const HISTORY_LIMIT = 20

/** Undo and redo, kept in memory only. */
export interface History<T> {
  past: readonly T[]
  present: T
  future: readonly T[]
}

export const startHistory = <T>(present: T): History<T> => ({ past: [], present, future: [] })

export function change<T>(h: History<T>, next: T, limit = HISTORY_LIMIT): History<T> {
  if (Object.is(next, h.present)) return h
  return { past: [...h.past, h.present].slice(-limit), present: next, future: [] }
}

/** Apply a clean-up to every step, for example after an item was deleted for good. */
export function mapHistory<T>(h: History<T>, f: (state: T) => T): History<T> {
  return { past: h.past.map(f), present: f(h.present), future: h.future.map(f) }
}

export function undo<T>(h: History<T>): History<T> {
  if (h.past.length === 0) return h
  return { past: h.past.slice(0, -1), present: h.past.at(-1)!, future: [h.present, ...h.future] }
}

export function redo<T>(h: History<T>): History<T> {
  if (h.future.length === 0) return h
  return { past: [...h.past, h.present], present: h.future[0]!, future: h.future.slice(1) }
}
