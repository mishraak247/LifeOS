import { describe, expect, it } from 'vitest'
import { readDeadlineTimer, readSetRest, remainingSetRest, timerClock, timerElapsed, timerPosition, validTimerPlan, type DeadlineTimer } from './deadline-timer'

const interval: DeadlineTimer = { plan: { work: 3, rest: 2, rounds: 3 }, elapsedMs: 0, startedAt: 1000 }
describe('separate absolute-clock timers', () => {
  it('catches up to the right phase without replaying phases and has no trailing rest', () => {
    expect(timerPosition(interval, 3999)).toEqual({ phase: 'Work', round: 1, left: 1 })
    expect(timerPosition(interval, 4000)).toEqual({ phase: 'Rest', round: 1, left: 2 })
    expect(timerPosition(interval, 6000)).toEqual({ phase: 'Work', round: 2, left: 3 })
    expect(timerPosition(interval, 11000)).toEqual({ phase: 'Work', round: 3, left: 3 })
    expect(timerPosition(interval, 14000)).toEqual({ phase: 'Complete', round: 3, left: 0 })
    expect(timerPosition(interval, 99999999)).toEqual({ phase: 'Complete', round: 3, left: 0 })
  })
  it('freezes active time when paused and does not count time before starting', () => {
    expect(timerElapsed(interval, 0)).toBe(0)
    const paused = { ...interval, startedAt: null, elapsedMs: timerElapsed(interval, 4250) }
    expect(timerPosition(paused, 999999)).toEqual({ phase: 'Rest', round: 1, left: 2 })
    expect(timerPosition({ ...paused, startedAt: 20000 }, 21750).phase).toBe('Work')
  })
  it('handles zero rest and rejects out-of-range or fractional durations', () => {
    expect(timerPosition({ ...interval, plan: { ...interval.plan, rest: 0 } }, 4000)).toEqual({ phase: 'Work', round: 2, left: 3 })
    for (const work of [0, -1, Infinity, 1.5, 14401]) expect(validTimerPlan({ work, rest: 1, rounds: 2 })).toBe(false)
    expect(validTimerPlan({ work: 14400, rest: 0, rounds: 1 })).toBe(true)
    expect(validTimerPlan({ work: 1, rest: 0, rounds: 21 })).toBe(false)
    expect(timerClock(14400)).toBe('4:00:00')
  })
  it('ignores malformed or unsupported records', () => {
    expect(readDeadlineTimer(JSON.stringify({ version: 1, ...interval }))).toEqual(interval)
    for (const raw of [null, '{', '{}', '{"version":1}', JSON.stringify({ version: 42, ...interval }), JSON.stringify({ version: 1, ...interval, elapsedMs: 999999 })]) {
      expect(readDeadlineTimer(raw)).toBeNull()
    }
  })
  it('validates manual set counters and derives rest without making workout writes', () => {
    const activeRest = { seconds: 2, sets: 3, done: 1, deadline: 7000 }
    expect(readSetRest(JSON.stringify({ version: 1, ...activeRest }))).toEqual(activeRest)
    expect(remainingSetRest(activeRest, 6500)).toBe(1)
    expect(remainingSetRest(activeRest, 123000)).toBe(0)
    expect(remainingSetRest(activeRest, 0)).toBe(2)
    expect(readSetRest(JSON.stringify({ version: 1, ...activeRest, done: 3 }))).toBeNull()
  })
})
