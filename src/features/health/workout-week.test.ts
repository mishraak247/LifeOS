import { expect, it } from 'vitest'
import type { WorkoutPlan } from '../../db/health'
import { startWorkout } from './domain'
import { workoutWeek } from './workout-week'

it('respects week start and counts recorded sets and mixed statuses per day', () => {
  const plan: WorkoutPlan = {
    id: crypto.randomUUID(), title: 'Example', notes: '', archived: false,
    exercises: [{ id: crypto.randomUUID(), title: 'Example exercise', sets: 2, reps: 3, weight: 0, minutes: 0 }],
  }
  const completed = startWorkout(plan, '2026-12-14')
  completed.exercises[0]!.sets.forEach(set => { set.done = true })
  const partial = startWorkout(plan, '2026-12-14')
  partial.exercises[0]!.sets[0]!.done = true
  const started = startWorkout(plan, '2026-12-14')
  const sunday = startWorkout(plan, '2026-12-13')
  const selected = new Date(2026, 11, 15, 12)
  const sessions = [completed, partial, started, sunday]
  const monday = workoutWeek(sessions, selected, 1)
  expect(monday).toHaveLength(7)
  expect(monday[0]).toMatchObject({ date: '2026-12-14', sessions: 3, complete: 1, partial: 1, started: 1, setsDone: 3, setsTotal: 6 })
  expect(monday[1]).toMatchObject({ date: '2026-12-15', sessions: 0, setsDone: 0, setsTotal: 0 })
  expect(workoutWeek(sessions, selected, 0)[0]).toMatchObject({ date: '2026-12-13', sessions: 1, started: 1 })
  expect(workoutWeek(sessions, selected, 6)[0]?.date).toBe('2026-12-12')
})
