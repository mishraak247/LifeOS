import { expect, test } from 'vitest'
import type { Reminder } from '../../db/productivity'
import { reminderClock, reminderDay, remindersForDay, reminderDue, snoozeReminder } from './domain'

const make = (time = '23:55'): Reminder => ({
  id: crypto.randomUUID(), title: 'Review', date: '2099-12-15', time,
  notes: '', snoozedUntil: null, completedAt: null,
})

test('cross-midnight snooze moves the projection without changing the original schedule', () => {
  const row = make()
  snoozeReminder(row, reminderDue(row), 10)
  expect(row.date).toBe('2099-12-15')
  expect(row.time).toBe('23:55')
  expect(reminderDay(row)).toBe('2099-12-16')
  expect(reminderClock(row)).toBe('00:05')
  expect(remindersForDay([row], '2099-12-15')).toEqual([])
  expect(remindersForDay([row], '2099-12-16')).toEqual([row])
})

test('day reminders are open only and sorted by effective due time', () => {
  const late = make(), early = make('08:00'), done = {...make('07:00'), completedAt: 1}
  expect(remindersForDay([late, done, early], '2099-12-15')).toEqual([early, late])
})
