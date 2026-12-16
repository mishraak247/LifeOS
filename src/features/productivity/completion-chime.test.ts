import { expect, it } from 'vitest'
import { crossedForegroundDeadline } from './completion-chime'

const before = { observedAt: 4750, deadline: 5000, visible: true }
const after = { ...before, observedAt: 5000 }

it('accepts only the first normal foreground crossing of the same deadline', () => {
  expect(crossedForegroundDeadline(before, after)).toBe(true)
  expect(crossedForegroundDeadline(after, { ...after, observedAt: 5250 })).toBe(false)
  expect(crossedForegroundDeadline(before, { ...after, deadline: 4800 })).toBe(false)
  expect(crossedForegroundDeadline(before, { ...after, deadline: null })).toBe(false)
})

it('skips reloads, hidden expiry and sleep catch-up', () => {
  expect(crossedForegroundDeadline(null, after)).toBe(false)
  expect(crossedForegroundDeadline({ ...before, visible: false }, after)).toBe(false)
  expect(crossedForegroundDeadline(before, { ...after, visible: false })).toBe(false)
  expect(crossedForegroundDeadline(before, { ...after, observedAt: 10000 })).toBe(false)
})
