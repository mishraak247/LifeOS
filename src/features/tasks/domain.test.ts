import { expect, it } from 'vitest'
import { blank, newTask, occurs } from '../../db/schema'
import { parseDay } from '../../lib/date'
import { progressFor } from '../home/day'
import { nextDate, plannerDays, rowsFor, taskRows, toggle } from './domain'

it.each([
  ['weekly', '2026-03-01', '2026-03-02', '2026-03-08'],
  ['weekly', '2026-10-25', '2026-10-26', '2026-11-01'],
  ['monthly', '2026-01-31', '2026-02-01', '2026-03-31'],
  ['yearly', '2024-02-29', '2025-01-01', '2028-02-29'],
  ['weekdays', '2026-12-11', '2026-12-12', '2026-12-14'],
  ['daily', '2026-12-31', '2027-01-01', '2027-01-01'],
] as const)('projects %s starting %s across calendar boundaries', (repeat, date, start, next) => {
  const task = { ...newTask(date), repeat }
  expect(nextDate(task, start)).toBe(next)
  expect(occurs(task, next)).toBe(true)
  expect(nextDate({ ...task, until: date }, start)).toBe(null)
})
it('counts a timed Care task only once and tracks partial checklists separately', () => {
  const state = blank()
  const date = '2026-12-14',
    sub = { title: 'Pack', id: crypto.randomUUID() }
  const progress = () => progressFor(plannerDays(state)(parseDay(date)!))
  expect(progress().percent).toBeNull()
  state.tasks.push({ ...newTask(date), category: 'Care', title: 'Walk', time: '10:00', subs: [sub] })
  const row = rowsFor(state, date)[0]!
  toggle(state, row, sub.id)
  expect(progress()).toEqual({ done: 0, total: 1, percent: 0 })
  toggle(state, row)
  expect(progress().percent).toBe(100)
  toggle(state, row)
  expect(rowsFor(state, date)[0]?.checked).toEqual([sub.id])
})
it('returns only the earliest overdue occurrence per task until it is cleared', () => {
  const state = blank()
  state.tasks.push({ ...newTask('2026-12-12'), title: 'Walk', repeat: 'daily' })
  const overdue = () => taskRows(state, 'Overdue', parseDay('2026-12-14')!)
  expect(overdue().map((r) => r.date)).toEqual(['2026-12-12'])
  toggle(state, overdue()[0]!)
  expect(overdue().map((r) => r.date)).toEqual(['2026-12-13'])
  toggle(state, overdue()[0]!)
  expect(overdue()).toEqual([])
})
