import 'fake-indexeddb/auto'
import { expect, it } from 'vitest'
import Dexie from 'dexie'
import { PlannerDB } from './repository'
import { blank, parseBackup, serialize, newTask, validate } from './schema'
import { change, rowsFor, toggle, remove } from '../features/tasks/domain'

const first = '2026-03-07'
function fixture() {
  const state = blank()
  const task = { ...newTask(first), title: 'Walk', repeat: 'daily' as const }
  state.tasks.push(task)
  return { state, task }
}

it('upgrades v1 tasks and persists settings and completion after reopening', async () => {
  const name = crypto.randomUUID()
  const old = new Dexie(name)
  old.version(1).stores({ tasks: 'id,date' })
  const { task } = fixture()
  await old.table('tasks').add({ id: task.id, date: first, title: 'Walk' })
  old.close()
  const db = new PlannerDB(name)
  const state = await db.load()
  expect(state.tasks[0]?.priority).toBe('Normal')
  state.settings.name = 'Amy'
  toggle(state, rowsFor(state, first)[0]!)
  await db.save(state)
  db.close()
  const reopened = new PlannerDB(name)
  const saved = await reopened.load()
  expect(saved.settings.name).toBe('Amy')
  expect(rowsFor(saved, first)[0]?.completed).toBe(true)
  await reopened.delete()
})
it('keeps one daily occurrence across DST and separates completion from the next date', () => {
  const { state } = fixture()
  toggle(state, rowsFor(state, first)[0]!)
  expect(rowsFor(state, first)).toHaveLength(1)
  expect(rowsFor(state, '2026-03-08')[0]?.completed).toBe(false)
  toggle(state, rowsFor(state, first)[0]!)
  expect(rowsFor(state, first)[0]?.completed).toBe(false)
})
it('preserves earlier history through edits and deletion of a series', () => {
  const { state, task } = fixture()
  toggle(state, rowsFor(state, first)[0]!)
  change(state, { ...task, title: 'New', date: '2026-03-08' }, '2026-03-08')
  expect(rowsFor(state, '2026-03-08')[0]?.task.title).toBe('New')
  remove(state, rowsFor(state, '2026-03-08')[0]!)
  expect(rowsFor(state, first)[0]?.completed).toBe(true)
  expect(rowsFor(state, '2026-03-08')).toHaveLength(0)
  expect(validate(state)).toEqual(state)
})
it('rejects duplicate records, wrong versions and unknown keys', () => {
  const { state, task } = fixture()
  expect(parseBackup(serialize(state))).toEqual(state)
  expect(() => parseBackup('{"version":44}')).toThrow()
  expect(() => parseBackup(serialize(state).replace('{', '{"__proto__":{},'))).toThrow()
  state.tasks.push(task)
  expect(() => validate(state)).toThrow()
})

it('rejects conflicting edits from a stale tab without overwriting the current planner', async () => {
  const name = crypto.randomUUID(),
    first = new PlannerDB(name),
    other = new PlannerDB(name)
  const empty = await first.initialize()
  expect(empty).toEqual(blank())
  await other.initialize()
  await first.save(fixture().state)
  await expect(other.save(empty)).rejects.toThrow(/another tab/)
  expect((await other.load()).tasks[0]?.title).toBe('Walk')
  other.close()
  await first.delete()
})

it('rolls back tasks, logs and settings together on a failed restore', async () => {
  const db = new PlannerDB(crypto.randomUUID())
  const { state } = fixture()
  toggle(state, rowsFor(state, first)[0]!)
  await db.save(state)
  db.table('logs').hook('creating', () => {
    throw Error('Simulated quota failure')
  })
  const replacement = fixture().state
  replacement.settings.name = 'New name'
  toggle(replacement, rowsFor(replacement, first)[0]!)
  await expect(db.save(replacement)).rejects.toThrow()
  expect(await db.load()).toEqual(state)
  await db.delete()
})

it('rejects malformed, duplicate and orphaned completion rows before import', () => {
  const { state } = fixture()
  toggle(state, rowsFor(state, first)[0]!)
  const valid = serialize(state)
  expect(() => parseBackup('not JSON')).toThrow()
  expect(() => parseBackup(valid.replace('2026-03-07', '2026-02-29'))).toThrow()
  const record = state.logs[0]!
  expect(() => validate({ ...state, logs: [record, record] })).toThrow()
  expect(() => validate({ ...state, tasks: [] })).toThrow()
  expect(() => validate({ ...state, logs: [{ ...record, checked: [crypto.randomUUID()] }] })).toThrow()
})
it('prevents a later edit from extending across a series split', () => {
  const { state, task } = fixture()
  change(state, { ...task, title: 'Split', date: '2026-03-08' }, '2026-03-08')
  expect(validate(state)).toEqual(state)
  state.tasks[0]!.until = ''
  expect(() => validate(state)).toThrow(/overlap/)
})
