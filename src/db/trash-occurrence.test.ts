import 'fake-indexeddb/auto'
import { expect, it } from 'vitest'
import { calendarDay, moveEvent } from '../features/modules'
import { blank, parseBackup, serialize, unexpiredPlanner, validate, type Appointment, type Planner } from './schema'
import { moveToTrash, permanentlyRemove, restoreTrash } from './trash'
import { retentionMs } from './trash-lifecycle'

function fixture() {
  const state = blank()
  const event: Appointment = {
    id: crypto.randomUUID(), title: 'Synthetic series', date: '2026-12-14', end: '2026-12-15',
    time: '', finish: '', category: 'Personal', color: 'Sage', location: '', description: '',
    repeat: 'weekly', until: '', excluded: [],
  }
  state.events.push(event)
  return { state, event }
}

it('restores only the matching recurring occurrence across its days without reviving a moved date', () => {
  const { state, event } = fixture()
  moveEvent(state, event.id, '2026-12-21', '2026-12-23')
  const id = crypto.randomUUID()
  moveToTrash(state, { kind: 'event-occurrence', id: event.id, origin: '2026-12-28' }, id)
  expect(calendarDay(state,'2026-12-29')).toHaveLength(0)
  expect(calendarDay(state,'2026-12-22')).toHaveLength(0)
  expect(calendarDay(state,'2026-12-23')).toHaveLength(1)
  const restored = parseBackup(serialize(state))
  restoreTrash(restored, id)
  expect(calendarDay(restored,'2026-12-29')).toHaveLength(1)
  expect(calendarDay(restored,'2026-12-22')).toHaveLength(0)
  expect(validate(restored).events[0]?.excluded).toEqual(['2026-12-21'])
})

it('keeps quarantined, expired and permanently removed occurrence records out of the live calendar', () => {
  const { state, event } = fixture()
  const now = Date.now()
  const id = crypto.randomUUID()
  moveToTrash(state, { kind: 'event-occurrence', id: event.id, origin: '2026-12-21' }, id, now)
  expect(() => moveToTrash(state, { kind: 'event', id: event.id }, crypto.randomUUID())).toThrow(/deleted occurrences/)
  const expired = unexpiredPlanner(state, now + retentionMs)
  expect(expired.events[0]?.trashExclusions).toBeUndefined()
  expect(expired.events[0]?.excluded).toEqual(['2026-12-21'])
  expect(expired.trash).toHaveLength(0)
  expect(validate(expired)).toEqual(expired)
  expect(() => restoreTrash(state, id, now + retentionMs)).toThrow(/expired/)
  permanentlyRemove(state, id)
  expect(calendarDay(state,'2026-12-21')).toHaveLength(0)
  expect(state.events[0]?.trashExclusions).toBeUndefined()
  expect(() => moveToTrash(state, { kind: 'event', id: event.id }, crypto.randomUUID())).not.toThrow()
})

it('rejects stale schedules, marker mismatches, and duplicated deleted dates without overwriting state', () => {
  const { state, event } = fixture()
  const id = crypto.randomUUID()
  moveToTrash(state, { kind: 'event-occurrence', id: event.id, origin: '2026-12-21' }, id)
  const before: Planner = structuredClone(state)
  expect(() => moveToTrash(state, { kind: 'event-occurrence', id: event.id, origin: '2026-12-21' }, crypto.randomUUID())).toThrow()
  expect(state).toEqual(before)
  event.finish = '08:00'
  expect(() => restoreTrash(state, id)).toThrow(/changed/)
  expect(state.trash.some(row => row.id === id)).toBe(true)
  event.finish = ''
  event.trashExclusions = []
  expect(() => validate(state)).toThrow(/requires its original event/)
})

it('expires markers during an attempted new operation without requiring a reload', () => {
  const { state, event } = fixture()
  const now = Date.now(), id = crypto.randomUUID()
  moveToTrash(state, { kind: 'event-occurrence', id: event.id, origin: '2026-12-21' }, id, now)
  moveToTrash(state, { kind: 'event', id: event.id }, crypto.randomUUID(), now + retentionMs)
  expect(validate(state).trash).toHaveLength(1)
  const payload = state.trash[0]?.payload
  expect(payload?.kind === 'event' && payload.event.excluded).toEqual(['2026-12-21'])
})

it('selective Calendar import keeps exclusions but does not silently overwrite local Trash links', async () => {
  const { planMerge } = await import('../features/settings/merge')
  const { state, event } = fixture()
  moveToTrash(state, { kind: 'event-occurrence', id: event.id, origin: '2026-12-21' }, crypto.randomUUID())
  const merged = await planMerge(blank(), state, [2])
  expect(merged.next.trash).toHaveLength(0)
  expect(merged.next.events[0]?.excluded).toEqual(['2026-12-21'])
  expect(merged.next.events[0]?.trashExclusions).toBeUndefined()
  const kept = await planMerge(state, merged.next, [2])
  expect(kept.next.trash).toEqual(state.trash)
  expect(kept.next.events).toEqual(state.events)
})

it('a stale database connection cannot undo a newer deletion of the same occurrence', async () => {
  const { PlannerDB } = await import('./repository')
  const dbName = crypto.randomUUID()
  const current = new PlannerDB(dbName)
  const stale = new PlannerDB(dbName)
  try {
    await current.load()
    const { state, event } = fixture()
    const first = crypto.randomUUID()
    moveToTrash(state, { kind: 'event-occurrence', id: event.id, origin: '2026-12-21' }, first)
    await current.save(state)
    const old = await stale.load()
    restoreTrash(old, first)
    const fresh = await current.load()
    restoreTrash(fresh, first)
    const second = crypto.randomUUID()
    moveToTrash(fresh, { kind: 'event-occurrence', id: event.id, origin: '2026-12-21' }, second)
    await current.save(fresh)
    await expect(stale.save(old)).rejects.toThrow(/changed in another tab/)
    const result = await current.load()
    expect(result.trash[0]?.id).toBe(second)
    expect(result.events[0]?.trashExclusions).toEqual([{ entryId: second, origin: '2026-12-21' }])
    expect(calendarDay(result, '2026-12-21')).toHaveLength(0)
  } finally {
    stale.close()
    await current.delete()
  }
})
