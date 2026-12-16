import { describe, expect, it } from 'vitest'
import { blank, parseBackup, serialize } from '../../db/schema'
import { parseDay } from '../../lib/date'
import { fitnessReport, quickWorkout } from './fitness-report'

describe('fitness activity summaries', () => {
  it('logs a completed timed session without a plan or schema change', () => {
    const state = blank()
    const session = quickWorkout(' Walking ', '2026-12-14', 13.5, 'Evening')
    state.workoutSessions.push(session)
    expect(state.workoutPlans).toEqual([])
    expect(parseBackup(serialize(state)).workoutSessions[0]).toEqual(session)
    expect(session.title).toBe('Walking')
    expect(() => quickWorkout('Walk', '2026-02-30', 1, '')).toThrow()
    expect(() => quickWorkout('Walk', '2026-12-14', 0, '')).toThrow()
  })

  it('counts real completed sessions, distinct days and actual duration within boundaries', () => {
    const records = [
      quickWorkout('Walk', '2026-12-14', 20, ''),
      quickWorkout('walk', '2026-12-14', 10, ''),
      quickWorkout('Cycling', '2026-12-13', 15, ''),
      quickWorkout('Old', '2026-10-25', 20, ''),
      quickWorkout('Future', '2026-12-21', 15, ''),
    ]
    const undone = quickWorkout('Partial', '2026-12-14', 15, '')
    undone.exercises[0]!.sets[0]!.done = false
    records.push(undone)
    const report = fitnessReport(records, parseDay('2026-12-16')!, 1, 2)
    expect(report).toMatchObject({ workouts: 2, totalMinutes: 30, activeDays: 1, averageMinutes: 15, remaining: 0, bestWeek: 2, goalWeeks: 1, averageWeekly: 3 / 8 })
    expect(report.weeks).toHaveLength(8)
    expect(report.mix).toEqual([{ label: 'Walk', count: 2 }, { label: 'Cycling', count: 1 }])
  })
})
