import { describe, expect, it } from 'vitest'
import { change, HISTORY_LIMIT, redo, startHistory, undo } from '../../src/domain/history.ts'

describe('undo and redo', () => {
  it('covers the last 20 changes', () => {
    let h = startHistory(0)
    for (let n = 1; n <= 25; n++) h = change(h, n)
    for (let n = 0; n < 40; n++) h = undo(h)
    expect(h.present).toBe(25 - HISTORY_LIMIT)
    for (let n = 0; n < 40; n++) h = redo(h)
    expect(h.present).toBe(25)
  })

  it('forgets undone changes after a new one', () => {
    let h = undo(change(change(startHistory('a'), 'b'), 'c'))
    h = change(h, 'd')
    expect(redo(h)).toBe(h)
    expect(undo(h).present).toBe('b')
  })

  it('does not record a change that changes nothing', () => {
    const h = startHistory('a')
    expect(change(h, 'a')).toBe(h)
    expect(undo(h)).toBe(h)
  })
})
