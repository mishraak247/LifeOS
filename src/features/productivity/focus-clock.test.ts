import { expect, it } from 'vitest'
import { blank, parseBackup, serialize } from '../../db/schema'
import { defaultPhaseMinutes, stopwatchClock, stopwatchElapsed } from './focus-clock'

it('calculates elapsed time across restart or clock rollback without updating the stored clock', () => {
  const record = { elapsedMs: 5010, startedAt: 9000 }
  expect(stopwatchElapsed(record, 11050)).toBe(7060)
  expect(stopwatchElapsed(record, 8999)).toBe(5010)
  expect(stopwatchElapsed({ ...record, startedAt: null }, 12000)).toBe(5010)
  expect(stopwatchClock(3661234)).toBe('01:01:01')
  expect(record.startedAt).toBe(9000)
})

it('preserves presets and stopwatch in current backup and reads older settings', () => {
  const data = blank()
  data.settings.pomodoroMinutes = { ...defaultPhaseMinutes, Focus: 40 }
  data.settings.stopwatch = { elapsedMs: 4500, startedAt: null }
  expect(parseBackup(serialize(data)).settings).toEqual(data.settings)
  expect(parseBackup(JSON.stringify({ version: 14, planner: blank() })).settings.stopwatch).toBeUndefined()
})
