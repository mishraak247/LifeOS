import { it, expect } from 'vitest'
import Dexie from 'dexie'
import { PlannerDB } from './repository'
import { blank, newTask, parseBackup, serialize, validate, type Habit, type Appointment } from './schema'
import { calendarDay, moveEvent, habitStats, moveCard } from '../features/modules'
import { rowsFor, plannerDays } from '../features/tasks/domain'
import { progressFor } from '../features/home/day'
import { parseDay } from '../lib/date'
const date = '2026-03-07'
const event: Appointment = {
  id: crypto.randomUUID(),
  date,
  end: '2026-03-08',
  time: '23:30',
  finish: '03:30',
  title: 'Trip',
  category: 'Travel',
  color: 'Butter',
  repeat: 'weekly',
  until: '',
  excluded: [],
  location: '',
  description: '',
}
const habit: Habit = {
  id: crypto.randomUUID(),
  title: 'Read',
  kind: 'Habit',
  category: 'Books',
  time: '',
  steps: [],
  archived: false,
  rules: [{ from: date, days: [1, 2, 3, 4, 5, 6], paused: false }],
}
it.each([true, false])('upgrades M1 atomically, valid=%s', async (valid) => {
  const name = crypto.randomUUID()
  const old = new Dexie(name)
  old
    .version(2)
    .stores({ tasks: 'id,date,order,category', settings: 'id', logs: '[taskId+date],taskId,date' })
  const t = { ...newTask(date), title: valid ? 'M1' : '' }
  await old.table('tasks').put(t)
  await old.table('logs').put({ taskId: t.id, date, checked: [], completedAt: t.createdAt })
  old.close()
  const db = new PlannerDB(name)
  if (valid) {
    const state = await db.load()
    expect(rowsFor(state, date)[0]?.completed).toBe(true)
    expect(state.tasks[0]).toEqual(t)
  } else {
    await expect(db.load()).rejects.toThrow()
    await old.open()
    expect(old.verno).toBe(2)
    expect(await old.table('tasks').get(t.id)).toEqual(t)
    old.close()
  }
  await db.delete()
})
it('accepts legacy planner exports and roundtrips new records', () => {
  const { settings, tasks, logs } = blank()
  expect(parseBackup(JSON.stringify({ version: 1, planner: { settings, tasks, logs } }))).toEqual(blank())
  const s = { ...blank(), events: [event], habits: [habit] }
  expect(parseBackup(serialize(s))).toEqual(s)
  expect(() => validate({ ...s, events: [event, event] })).toThrow()
  expect(() =>
    validate({ ...s, tasks: [{ ...newTask(date), title: 'Invalid', projectId: crypto.randomUUID() }] }),
  ).toThrow()
})
it('keeps wall times across DST and detaches one move', () => {
  const s = { ...blank(), events: [structuredClone(event)] }
  expect(calendarDay(s, '2026-03-08')).toHaveLength(1)
  moveEvent(s, event.id, date, '2026-03-10')
  expect(calendarDay(s, date)).toHaveLength(0)
  expect(calendarDay(s, '2026-03-10')[0]?.time).toBe('23:30')
  expect(calendarDay(s, '2026-03-14')[0]?.time).toBe('23:30')
  expect(validate(s)).toEqual(s)
})
it('skips rest days and breaks streaks on missed scheduled days', () => {
  const done = new Set([date, '2026-03-09'])
  expect(habitStats(habit, parseDay('2026-03-10')!, done).current).toBe(2)
  expect(habitStats(habit, parseDay('2026-03-11')!, done)).toMatchObject({ current: 0, longest: 2 })
})
it('shares Done with Home without counting time blocks', () => {
  const s = blank()
  s.tasks.push({ ...newTask(date), title: 'Write', repeat: 'daily', time: '10:00' })
  s.events.push(event)
  s.habits.push(habit)
  moveCard(s, rowsFor(s, date)[0]!, 'Done')
  expect(progressFor(plannerDays(s)(parseDay(date)!))).toEqual({ done: 1, total: 2, percent: 50 })
  expect(rowsFor(s, '2026-03-08')[0]?.completed).toBe(false)
  moveCard(s, rowsFor(s, date)[0]!, 'Backlog')
  expect(s.logs).toHaveLength(0)
})

it('retains checked step history after editing a template and restoring a complete v2 backup', async () => {
  const s = blank()
  const id = crypto.randomUUID()
  const product = crypto.randomUUID()
  s.projects.push({
    id,
    title: 'Project',
    columns: ['Backlog', 'To do', 'In progress', 'Done'],
    color: 'Sage',
    icon: 'Leaf',
    date,
    status: 'Archived',
    notes: '',
    description: '',
    deadline: '',
  })
  s.tasks.push({ ...newTask(date), title: 'Draft', projectId: id })
  s.products.push({
    id: product,
    title: 'Journal',
    quantity: 1,
    notes: '',
    buy: false,
    category: 'Books',
    photo: '',
  })
  s.events.push(event)
  s.habits.push({ ...habit, steps: ['Read'], products: [product] })
  s.checks.push({ habitId: habit.id, date, done: true, steps: ['Read'], checked: ['Read'] })
  s.habits[0]!.steps = ['Choose book']
  const db = new PlannerDB(crypto.randomUUID())
  await db.save(parseBackup(serialize(s)))
  expect(await db.load()).toEqual(s)
  await db.save(blank())
  expect(await db.load()).toEqual(blank())
  await db.delete()
})
it('skips paused intervals in both counts and streaks', () => {
  const h = {
    ...habit,
    rules: [
      ...habit.rules,
      { from: '2026-03-09', days: [1, 2], paused: true },
      { from: '2026-03-11', days: [3], paused: false },
    ],
  }
  expect(habitStats(h, parseDay('2026-03-11')!, new Set([date, '2026-03-11']))).toMatchObject({
    current: 2,
    longest: 2,
    monthTotal: 2,
  })
})
