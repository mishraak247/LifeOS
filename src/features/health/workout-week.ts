import type { WorkoutSession } from '../../db/health'
import { dayKey, weekOf } from '../../lib/date'
import { workoutProgress } from './domain'

export function workoutWeek(sessions: readonly WorkoutSession[], selected: Date, weekStart: number) {
  const rows = weekOf(selected, weekStart).map(day => ({
    day, date: dayKey(day), sessions: 0, complete: 0, started: 0, partial: 0, setsDone: 0, setsTotal: 0
  }))
  const indexed = new Map(rows.map(row => [row.date, row]))
  for (const session of sessions) {
    const row = indexed.get(session.date)
    if (!row) continue
    const { done, total } = workoutProgress(session)
    row.sessions++
    row.setsDone += done
    row.setsTotal += total
    if (done === 0) row.started++
    else if (done === total) row.complete++
    else row.partial++
  }
  return rows
}
