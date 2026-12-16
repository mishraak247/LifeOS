import { workoutSessionSchema, type WorkoutSession } from '../../db/health'
import { dayKey, offsetDay, parseDay, weekOf } from '../../lib/date'

export const activityPresets = ['Strength training', 'Yoga and stretching', 'Walking and cardio', 'Running', 'Cycling', 'Meditation or mobility'] as const

// Historical workout sessions already support absent plans. Use a separate UUID as
// provenance and the existing session format so backups and Trash need no migration.
export function quickWorkout(title: string, date: string, minutes: number, notes: string): WorkoutSession {
  if (!parseDay(date) || !Number.isFinite(minutes) || minutes <= 0 || minutes > 1440)
    throw Error('Choose a valid date and enter a duration greater than zero, up to 1,440 minutes.')
  return workoutSessionSchema.parse({
    id: crypto.randomUUID(), planId: crypto.randomUUID(), title, date, notes,
    exercises: [{ id: crypto.randomUUID(), title, sets: [{ reps: 0, weight: 0, minutes, done: true }] }],
  })
}

export function fitnessReport(sessions: readonly WorkoutSession[], selected: Date, first: number, goal: number) {
  const end = weekOf(selected, first)[6]!
  const beginning = offsetDay(end, -55)
  const from = dayKey(beginning), to = dayKey(end)
  const selectedFrom = dayKey(offsetDay(end, -6))
  const weeks = Array.from({ length: 8 }, (_, i) => {
    const day = offsetDay(beginning, i * 7)
    return { day, start: dayKey(day), count: 0 }
  })
  const weekdays = Array.from({ length: 7 }, (_, i) => ({ day: offsetDay(beginning, i), count: 0 }))
  const byWeek = new Map(weeks.map(week => [week.start, week]))
  const activeDays = new Set<string>(), mix = new Map<string, { label: string; count: number }>()
  let workouts = 0, totalMinutes = 0, timedWorkouts = 0
  for (const session of sessions) {
    if (session.date < from || session.date > to) continue
    const sets = session.exercises.flatMap(ex => ex.sets)
    if (!sets.length || sets.some(set => !set.done)) continue
    const date = parseDay(session.date)
    if (!date) continue
    const week = byWeek.get(dayKey(weekOf(date, first)[0]!))
    if (!week) continue
    week.count++
    weekdays[(date.getDay() + 7 - first) % 7]!.count++
    const label = session.title.trim()
    const category = mix.get(label.toLowerCase()) ?? { label, count: 0 }
    category.count++
    mix.set(label.toLowerCase(), category)
    if (session.date < selectedFrom) continue
    workouts++
    activeDays.add(session.date)
    const minutes = sets.reduce((sum, set) => sum + set.minutes, 0)
    totalMinutes += minutes
    if (minutes > 0) timedWorkouts++
  }
  const total = weeks.reduce((sum, week) => sum + week.count, 0)
  return {
    workouts, totalMinutes, timedWorkouts, activeDays: activeDays.size,
    averageMinutes: timedWorkouts ? totalMinutes / timedWorkouts : null,
    remaining: Math.max(0, goal - workouts), goalWeeks: weeks.filter(week => week.count >= goal).length,
    bestWeek: Math.max(...weeks.map(week => week.count)),
    averageWeekly: total / weeks.length,
    weekdays, weeks,
    mix: [...mix.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label)),
  }
}
