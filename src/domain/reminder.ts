import type { Drawing, SavedLook } from './types.ts'

const DAY = 24 * 60 * 60 * 1000
export const REMIND_AFTER_DAYS = 30
const ENOUGH_TO_LOSE = 3

interface State {
  looks: Pick<SavedLook, 'updatedAt'>[]
  drawings: Pick<Drawing, 'createdAt'>[]
  lastBackup?: string | undefined
  /** Set when the teen says "later". */
  hintAfter?: string | undefined
}

/** Is it time for a quiet reminder? Only when something new would be lost, and at most once a month. */
export function backupDue({ looks, drawings, lastBackup = '', hintAfter = '' }: State, now: Date): boolean {
  if (looks.length + drawings.length < ENOUGH_TO_LOSE || now.toISOString() < hintAfter) return false
  if (lastBackup && now.getTime() - Date.parse(lastBackup) < REMIND_AFTER_DAYS * DAY) return false
  return [...looks.map((l) => l.updatedAt), ...drawings.map((d) => d.createdAt)].some((at) => at > lastBackup)
}

export const remindLater = (now: Date) => new Date(now.getTime() + REMIND_AFTER_DAYS * DAY).toISOString()
