import { dayKey, offsetDay, parseDay } from '../../lib/date'
import { calendarDay } from '../modules'
import { scheduled, occurs, type Task, type Planner, type Settings } from '../../db/schema'
import type { PlanForDay, ProgressCategory } from '../home/day'
import { healthProgressItems } from '../health/progress'
export interface Row {
  task: Task
  date: string
  completed: boolean
  checked: string[]
}
export function rowsFor(state: Planner, key: string): Row[] {
  const logs = new Map(state.logs.filter((l) => l.date === key).map((l) => [l.taskId, l]))
  return state.tasks
    .filter((t) => occurs(t, key))
    .sort((a, b) => a.order - b.order)
    .map((task) => {
      const l = logs.get(task.id)
      return {
        task,
        date: key,
        completed: !!l?.completedAt,
        checked: l?.checked ?? [],
      }
    })
}
export function plannerDays(state: Planner): PlanForDay {
  return (day) => {
    const rows = rowsFor(state, dayKey(day)).map((row) => ({
      ...row,
      title: row.task.title,
      category: (row.task.category.toLowerCase() === 'care' ? 'Self-care' : row.task.projectId || row.task.category.toLowerCase() === 'work' ? 'Work' : row.task.time ? 'Schedule' : 'Tasks') as ProgressCategory,
    }))
    const care = (r: Row) => r.task.category.toLowerCase() === 'care'
    const key = dayKey(day)
    const events = [
      ...calendarDay(state, key),
      ...state.goals.filter(g=>g.status==='Active' && g.deadline===key).map(g=>({title:g.title+' · Goal deadline',time:''})),
      ...state.projects
        .filter((p) => p.deadline === key && p.status !== 'Archived')
        .map((p) => ({ title: p.title + ' · Deadline', time: '' })),
    ].map((e) => ({
      title: e.title,
      hour: Number(e.time.slice(0, 2)),
      minute: Number(e.time.slice(3)),
    }))
    const done = new Set(state.checks.filter((c) => c.date === key && c.done).map((c) => c.habitId))
    const habits = state.habits
      .filter((h) => scheduled(h, key))
      .map((h) => ({ title: h.title, completed: done.has(h.id), category: (h.kind === 'Habit' ? 'Habits' : h.kind === 'Tracker' ? 'Trackers' : 'Self-care') as ProgressCategory }))
    return {
      events,
      tasks: rows.filter((r) => !care(r)),
      care: [...rows.filter(care), ...habits],
      health: healthProgressItems(state, key),
    }
  }
}
export function toggle(state: Planner, row: Row, sub?: string) {
  const match = state.logs.find((l) => l.date === row.date && l.taskId === row.task.id)
  const entry = match ?? {
    taskId: row.task.id,
    date: row.date,
    completedAt: null,
    checked: [] as string[],
  }
  if (sub)
    entry.checked = entry.checked.includes(sub)
      ? entry.checked.filter((id) => id !== sub)
      : [...entry.checked, sub]
  else entry.completedAt = entry.completedAt ? null : new Date().toISOString()
  if (!match) state.logs.push(entry)
  if (!entry.checked.length && !entry.completedAt) state.logs = state.logs.filter((l) => l !== entry)
}
// Split a recurring template at the selected occurrence. Earlier history keeps its original owner.
function detach(state: Planner, id: string, from: string) {
  const old = state.tasks.find((t) => t.id === id)!
  const split = old.date < from
  if (split) old.until = dayKey(offsetDay(parseDay(from)!, -1))
  else state.tasks = state.tasks.filter((t) => t.id !== id)
  return split
}
export function change(state: Planner, task: Task, from?: string) {
  const next = { ...task, updatedAt: new Date().toISOString() }
  if (!from) next.order = state.tasks.reduce((n, t) => Math.max(n, t.order + 1), 0)
  else {
    if (detach(state, task.id, from)) {
      if (next.date < from) throw Error('This date overlaps earlier repetitions. Choose this day or later.')
      next.seriesId = task.seriesId ?? task.id
      next.id = crypto.randomUUID()
    }
    for (const log of state.logs.filter((l) => l.taskId === task.id && l.date >= from)) {
      log.taskId = next.id
      if (log.date === from) log.date = next.date
      if (!occurs(next, log.date))
        throw Error('This change would remove another day’s progress. Reopen that occurrence first.')
      log.checked = log.checked.filter((id) => next.subs.some((s) => s.id === id))
    }
  }
  state.tasks.push(next)
}
export function remove(state: Planner, row: Row) {
  detach(state, row.task.id, row.date)
  if (!state.tasks.some((t) => t.id === row.task.id))
    for (const n of state.notes) if (n.task === row.task.id) delete n.task
  state.logs = state.logs.filter((l) => l.taskId !== row.task.id || l.date < row.date)
}
export function reorder(state: Planner, id: string, target: string) {
  const sorted = state.tasks.sort((a, b) => a.order - b.order)
  const i = sorted.findIndex((t) => t.id === id),
    j = sorted.findIndex((t) => t.id === target)
  if (i < 0 || j < 0) return
  sorted.splice(j, 0, ...sorted.splice(i, 1))
  sorted.forEach((t, n) => (t.order = n))
}
export function prettyDate(day: Date, s: Settings) {
  const [y, m, d] = dayKey(day).split('-')
  switch (s.format) {
    case 'Local':
      return day.toLocaleDateString(undefined, {
        dateStyle: 'full',
        calendar: 'gregory',
      })
    case 'DD/MM/YYYY':
      return [d, m, y].join('/')
    case 'MM/DD/YYYY':
      return [m, d, y].join('/')
    default:
      return dayKey(day)
  }
}
export function prettyTime(value: string, s: Settings) {
  if (!value) return ''
  if (s.clock === '24 hour') return value
  return new Date('2000-01-01T' + value).toLocaleTimeString(undefined, {
    timeStyle: 'short',
    ...(s.clock === '12 hour' ? { hour12: true } : {}),
  })
}

export type View = 'All' | 'Today' | 'Upcoming' | 'Overdue' | 'Date'
// Jump directly to the next candidate, including when years have elapsed.
export function nextDate(task: Task, start: string): string | null {
  if (task.until && start > task.until) return null
  if (start <= task.date) return task.date
  if (task.repeat === 'none') return null
  const date = parseDay(start)!
  const base = parseDay(task.date)!
  switch (task.repeat) {
    case 'weekly':
      date.setDate(date.getDate() + ((7 + base.getDay() - date.getDay()) % 7))
      break
    case 'weekdays':
      if (date.getDay() % 6 === 0) date.setDate(date.getDate() + (date.getDay() === 0 ? 1 : 2))
      break
    case 'monthly':
    case 'yearly': {
      const month = task.repeat === 'monthly'
      date.setDate(1)
      if (!month) date.setMonth(base.getMonth())
      for (;;) {
        const candidate = new Date(date)
        candidate.setDate(base.getDate())
        if (candidate.getFullYear() > 9999) return null
        if (candidate.getMonth() === date.getMonth() && dayKey(candidate) >= start) {
          date.setTime(candidate.getTime())
          break
        }
        date.setMonth(date.getMonth() + (month ? 1 : 12))
      }
    }
  }
  const result = dayKey(date)
  return date.getFullYear() <= 9999 && occurs(task, result) ? result : null
}
// One row per definition. Overdue resurfaces the next missed day once this one is done.
export function taskRows(state: Planner, view: View, today: Date, selected = today): Row[] {
  const now = dayKey(today)
  if (view === 'Today' || view === 'Date') return rowsFor(state, view === 'Today' ? now : dayKey(selected))
  const logs = new Map(state.logs.map((l) => [l.taskId + l.date, l]))
  const result: Row[] = []
  for (const task of state.tasks) {
    let date: string | null = task.date
    if (view === 'Upcoming')
      date =
        today.getFullYear() === 9999 && now === '9999-12-31'
          ? null
          : nextDate(task, dayKey(offsetDay(today, 1)))
    if (view === 'Overdue') {
      while (date && date < now && logs.get(task.id + date)?.completedAt)
        date = nextDate(task, dayKey(offsetDay(parseDay(date)!, 1)))
      if (!date || date >= now) continue
    }
    if (view === 'All') date = nextDate(task, now) ?? task.date
    if (!date) continue
    const log = logs.get(task.id + date)
    result.push({
      task,
      date,
      completed: !!log?.completedAt,
      checked: log?.checked ?? [],
    })
  }
  return result.sort((a, b) => a.task.order - b.task.order)
}
