import { occurs, scheduled, type Appointment, type Planner, type Habit } from '../db/schema'
import { dayKey, offsetDay, parseDay, weekOf } from '../lib/date'
import { toggle, type Row } from './tasks/domain'

export const shift = (key: string, n: number) => dayKey(offsetDay(parseDay(key)!, n))
export const distance = (a: string, b: string) => (Date.parse(b) - Date.parse(a)) / 86400000
export function calendarDay(s: Planner, key: string) {
  const items: { event: Appointment; origin: string; time: string; title: string }[] = []
  for (const event of s.events) {
    if (event.date > key) continue
    const span = distance(event.date, event.end)
    const days = event.repeat === 'none' ? 0 : Math.min(span, distance(event.date, key))
    // A long repeating block is shown once per visible date, using its latest active start.
    if (event.repeat === 'none' && event.end < key) continue
    const start = event.repeat === 'none' ? event.date : event.until && event.until < key ? event.until : key
    if (distance(start, key) > span) continue
    for (let n = 0; n <= Math.min(days, span - distance(start, key)); n++) {
      const origin = shift(start, -n)
      if (origin < event.date) break
      if (!occurs(event, origin) || event.excluded.includes(origin)) continue
      items.push({ event, origin, title: event.title, time: key === origin ? event.time : '' })
      break
    }
  }
  return items.sort((a, b) => a.time.localeCompare(b.time))
}
export function moveEvent(s: Planner, id: string, origin: string, target: string) {
  const e = s.events.find((e) => e.id === id)
  if (!e || !occurs(e, origin) || e.excluded.includes(origin)) throw Error('This occurrence is no longer available.')
  if (target === origin) return
  const end = shift(target, distance(e.date, e.end))
  if (e.repeat === 'none') {
    e.date = target
    e.end = end
    return
  }
  if (occurs(e, target) && !e.excluded.includes(target))
    throw Error('An occurrence already starts on that day.')
  e.excluded.push(origin)
  const moved: Appointment = { ...e, id: crypto.randomUUID(), date: target, end, excluded: [], repeat: 'none', until: '' }
  delete moved.trashExclusions
  s.events.push(moved)
}
export function moveCard(s: Planner, row: Row, column: string) {
  const t = s.tasks.find((t) => t.id === row.task.id)!
  if (column !== 'Done') t.column = column
  if (row.completed !== (column === 'Done')) toggle(s, row)
}
export function checkHabit(s: Planner, id: string, date: string, step?: string) {
  let c = s.checks.find((c) => c.habitId === id && c.date === date)
  if (!c) {
    c = { habitId: id, date, done: false, checked: [], steps: [...s.habits.find((h) => h.id === id)!.steps] }
    s.checks.push(c)
  }
  if (step) c.checked = c.checked.includes(step) ? c.checked.filter((k) => k !== step) : [...c.checked, step]
  else c.done = !c.done
  if (!c.done && !c.checked.length) s.checks = s.checks.filter((r) => r !== c)
}
export function habitStats(h: Habit, selected: Date, done: Set<string>, first = 1) {
  const key = dayKey(selected),
    week = dayKey(weekOf(selected, first)[0]!).replace(/^0000-.*/, '0001-01-01'),
    month = key.slice(0, 7)
  let current = 0,
    longest = 0,
    weekTotal = 0,
    weekDone = 0,
    monthTotal = 0,
    monthDone = 0
  // Only walk scheduled dates between the first recorded success and today for streaks.
  const earliest = [...done].sort()[0] ?? key
  const begin = [earliest, week, month + '-01'].sort()[0]!
  for (let d = parseDay(begin)!; dayKey(d) <= key && d.getFullYear() <= 9999; d = offsetDay(d, 1)) {
    const k = dayKey(d)
    if (!scheduled(h, k)) continue
    const hit = done.has(k)
    if (hit) current++
    else if (k < key) current = 0
    longest = Math.max(current, longest)
    if (k >= week) {
      weekTotal++
      if (hit) weekDone++
    }
    if (k.startsWith(month)) {
      monthTotal++
      if (hit) monthDone++
    }
  }
  return { current, longest, weekTotal, weekDone, monthTotal, monthDone }
}
