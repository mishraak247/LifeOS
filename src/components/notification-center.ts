import type { Planner } from '../db/schema'
import { scheduled } from '../db/schema'
import { dayKey, offsetDay } from '../lib/date'
import { reminderDay, reminderDue } from '../features/productivity/domain'
import { supplementScheduled } from '../features/health/domain'
import { calendarDay } from '../features/modules'
import { billDue } from '../features/money/domain'

export const noticeKinds = ['Reminders', 'Routines', 'Calendar', 'Timer', 'Bills', 'Supplements'] as const
export type NoticeKind = typeof noticeKinds[number]
export type Notice = { id: string; kind: NoticeKind; title: string; detail: string; path: string; date: string; time?: string }
export type NoticePrefs = { read: string[]; cleared: string[]; muted: NoticeKind[] }
export const noticeKey = 'lifeos.notifications.v1'
export const noticeEvent = 'lifeos-notifications-change'
export const maxNotices = 1500
const empty = (): NoticePrefs => ({ read: [], cleared: [], muted: [] })

export function readNotices(): NoticePrefs {
  try {
    const raw = localStorage.getItem(noticeKey)
    if (!raw || raw.length > 750_000) return empty()
    const value = JSON.parse(raw) as Partial<NoticePrefs> | null
    const ids = (items: unknown) => Array.isArray(items) ? [...new Set(items.filter((item): item is string => typeof item === 'string' && /^[a-zA-Z0-9:.-]{1,125}$/.test(item)))].slice(0, maxNotices) : []
    return { read: ids(value?.read), cleared: ids(value?.cleared), muted: Array.isArray(value?.muted) ? noticeKinds.filter(kind => value.muted?.includes(kind)) : [] }
  } catch { return empty() }
}
export function writeNotices(update: (current: NoticePrefs) => NoticePrefs): boolean {
  try {
    const result = update(readNotices())
    localStorage.setItem(noticeKey, JSON.stringify({ ...result, read: [...new Set(result.read)].slice(0, maxNotices), cleared: [...new Set(result.cleared)].slice(0, maxNotices) }))
    window.dispatchEvent(new Event(noticeEvent))
    return true
  } catch { return false }
}
export function noticesFor(state: Planner, now: number): Notice[] {
  const day = new Date(now), today = dayKey(day), tomorrow = dayKey(offsetDay(day, 1))
  const rows: Notice[] = []
  for (const r of state.reminders) if (r.completedAt === null && reminderDue(r) <= now) {
    const date = reminderDay(r)
    rows.push({ id: 'reminder:' + r.id + ':' + reminderDue(r), kind: 'Reminders', title: r.title, detail: 'Due reminder', date, path: '/reminders?date=' + date })
  }
  const finishedHabits = new Set(state.checks.filter(c => c.date === today && c.done).map(c => c.habitId))
  for (const h of state.habits) if (scheduled(h, today) && h.time && !finishedHabits.has(h.id)) {
    const kind = h.kind === 'Habit' ? 'habits' : h.kind === 'Tracker' ? 'trackers' : 'care'
    rows.push({ id: 'routine:' + h.id + ':' + today, kind: 'Routines', title: h.title, time: h.time, date: today, detail: 'Timed routine', path: '/' + kind + '?date=' + today })
  }
  for (const date of [today, tomorrow]) {
    for (const e of calendarDay(state, date)) if (e.origin === date) {
      rows.push({ id: 'event:' + e.event.id + ':' + date, kind: 'Calendar', title: e.title, ...(e.time ? { time: e.time } : {}), date, detail: 'Calendar event', path: '/calendar?date=' + date })
    }
  }
  for (const run of state.focusRuns) if (run.status === 'Completed' && run.ended !== null && dayKey(new Date(run.ended)) === today) {
    rows.push({ id: 'timer:' + run.id, kind: 'Timer', title: run.title, date: today, detail: run.mode + ' completed', path: '/timer' })
  }
  const dates = Array.from({ length: 8 }, (_, i) => dayKey(offsetDay(day, i)))
  const datesSet = new Set(dates)
  const months = [...new Set(dates.map(date => date.slice(0,7)))]
  const paid = new Set(state.moneyEntries.filter(entry => entry.billId && entry.billMonth).map(entry => entry.billId + ':' + entry.billMonth))
  for (const bill of state.moneyBills) for (const month of months) {
    const date = billDue(bill, month)
    if (date && datesSet.has(date) && !paid.has(bill.id + ':' + month))
      rows.push({ id: 'bill:' + bill.id + ':' + date, kind: 'Bills', title: bill.title, date, detail: 'Unpaid bill', path: '/money?date=' + date })
  }
  for (const item of state.supplements) {
    if (item.archived) continue
    if (item.time && supplementScheduled(item, today) && !item.logs.some(log => log.date === today))
      rows.push({ id: 'dose:' + item.id + ':' + today, kind: 'Supplements', title: item.title, date: today, time: item.time, detail: 'Dose not logged', path: '/supplements?date=' + today })
    if (item.stock <= item.low)
      rows.push({ id: 'stock:' + item.id + ':' + today + ':' + item.stock, kind: 'Supplements', title: item.title, date: today, detail: 'Low stock', path: '/supplements?date=' + today })
  }
  return rows.sort((a,b) => a.date.localeCompare(b.date) || (a.time ?? '').localeCompare(b.time ?? '') || a.title.localeCompare(b.title))
}
