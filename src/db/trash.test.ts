// @vitest-environment node
import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { expect, test, vi } from 'vitest'
import { produce } from 'immer'
import { PlannerDB } from './repository'
import { blank, defaults, newTask, parseBackup, serialize, validate } from './schema'
import { moveToTrash, restoreTrash } from './trash'
import { retentionMs } from './trash-lifecycle'
import { makeItem, makeList } from '../features/living/domain'
import { makeNote } from '../features/living/templates'

const first = '2026-10-05', next = '2026-10-12', later = '2026-10-19'
const key = () => crypto.randomUUID()
test('task Trash restores the original UUID, history, checklist and notes without changing note contents', () => {
  const state = blank(), task = { ...newTask(first), title: 'Weekly review' }, id = key(), sub = key()
  task.subs.push({ id: sub, title: 'Keep checked' })
  const note = { ...makeNote('Blank note'), task: task.id }
  state.notes.push(note)
  state.tasks.push(task)
  state.logs.push({ taskId: task.id, date: first, completedAt: '2026-10-05T10:00:00.000Z', checked: [sub] })
  const before = validate(state)
  const deleted = produce(before, draft => moveToTrash(draft, {kind: 'task', id: task.id}, id))
  expect(deleted.tasks).toHaveLength(0)
  expect(deleted.logs).toHaveLength(0)
  expect(deleted.notes[0]?.task).toBeUndefined()
  const loaded = parseBackup(serialize(deleted))
  expect(loaded.trash[0]?.expiresAt).toBe(deleted.trash[0]?.expiresAt)
  const restored = produce(loaded, draft => restoreTrash(draft, id))
  expect(validate(restored)).toEqual(before)
})

test('recurring task suffix refuses a changed prefix, preserves prior history and retains reorder on restore', () => {
  const state = blank(), task = { ...newTask(first), title: 'Weekly review', repeat: 'weekly' as const }, id = key()
  state.tasks.push(task)
  for (const date of [first, next, later]) state.logs.push({ taskId: task.id, date, completedAt: null, checked: [] })
  const deleted = produce(state, draft => moveToTrash(draft, { kind: 'task', id: task.id, from: next }, id))
  expect(deleted.tasks[0]?.until).toBe('2026-10-11')
  expect(deleted.logs.map(l => l.date)).toEqual([first])
  const changed = produce(deleted, draft => { draft.tasks[0]!.title = 'Changed prefix' })
  expect(() => produce(changed, draft => restoreTrash(draft, id))).toThrow(/earlier part/)
  const reordered = produce(deleted, draft => { draft.tasks[0]!.order = 23 })
  const restored = produce(reordered, draft => restoreTrash(draft, id))
  expect(validate(restored).tasks[0]).toMatchObject({ id: task.id, order: 23, until: '' })
  expect(restored.logs.map(l => l.date)).toEqual([first, next, later])
})

test('grocery item needs its parent; restoring a list and then the item preserves inventory and flags', () => {
  const state = blank(), list = makeList(first), itemId = key(), listId = key()
  const linked = { id: key(), title: 'Milk', category: 'Dairy', quantity: 7, notes: '', photo: '', buy: false }
  const a = { ...makeItem(list.id), title: 'Milk', bought: true, stocked: true, productId: linked.id }
  const b = { ...makeItem(list.id), title: 'Bread' }
  state.lists.push(list)
  state.items.push(a,b)
  state.products.push(linked)
  moveToTrash(state, { kind: 'grocery-item', id: a.id }, itemId)
  moveToTrash(state, { kind: 'grocery-list', id: list.id }, listId)
  const before = structuredClone(state)
  expect(() => restoreTrash(state, itemId)).toThrow(/parent grocery list/)
  expect(state).toEqual(before)
  restoreTrash(state, listId)
  expect(state.items).toEqual([b])
  restoreTrash(state, itemId)
  expect(validate(state).items).toEqual([b,a])
  expect(state.products).toEqual([linked])
})

test('conflicting grocery source and reassigned note are not overwritten', () => {
  const state = blank(), list = makeList(first), task = { ...newTask(first), title: 'Weekly review' }, other = { ...newTask(first), title: 'Other task' }, itemKey = key(), taskKey = key()
  const product = { id: key(), title:'Tomatoes', quantity:3, category:'Veg', notes:'', photo:'', buy:false }
  const item = {...makeItem(list.id),title:'Tomatoes', productId:product.id}
  state.lists.push(list)
  state.items.push(item)
  state.tasks.push(task,other)
  state.notes.push({...makeNote('Blank note'),task:task.id})
  state.products.push(product)
  moveToTrash(state,{kind:'task',id:task.id},taskKey)
  moveToTrash(state,{kind:'grocery-item',id:item.id},itemKey)
  state.notes[0]!.task=other.id
  state.items.push({...item,id:key()})
  const before = structuredClone(state)
  expect(() => restoreTrash(state,taskKey)).toThrow(/linked to another task/)
  expect(() => restoreTrash(state,itemKey)).toThrow(/already on the list/)
  expect(state).toEqual(before)
})

test('expired data is inaccessible exactly at 30 days and cannot reappear via export; v9 remains readable', () => {
  const now = Date.now(), data = blank(), task = { ...newTask(first), title: 'Weekly review' }, id = key()
  data.tasks.push(task)
  const legacy = Object.fromEntries(Object.entries(data).filter(([field]) => field !== 'trash'))
  expect(parseBackup(JSON.stringify({version:9, planner:legacy})).trash).toEqual([])
  moveToTrash(data, {kind:'task', id:task.id}, id, now - retentionMs)
  expect(() => restoreTrash(data,id,now)).toThrow(/expired/)
  expect(parseBackup(serialize(data)).trash).toEqual([])
  expect(() => parseBackup(JSON.stringify({version:10, planner:legacy}))).toThrow()
  expect(() => restoreTrash(structuredClone(data),id,now-1)).not.toThrow()
})

test('transactional deletion and restore survive reload and reject stale connection; expired rows purge on save', async () => {
  const a = new PlannerDB('trash-' + key()), b = new PlannerDB(a.name)
  const task = { ...newTask(first), title: 'Weekly review' }, id = key(), expired = key()
  try {
    // Deterministic indexed expiry boundary.
    const now = Date.now()
    const current = blank()
    current.tasks.push(task)
    await a.save(current)
    await b.load()
    const deleted = produce(await a.load(), s => moveToTrash(s,{kind:'task',id:task.id},id,now))
    await a.save(deleted)
    await expect(b.save(current)).rejects.toThrow(/another tab/)
    const disk = await b.load()
    expect(disk.trash.map(row => row.id)).toEqual([id])
    await b.save(produce(disk, s => restoreTrash(s,id)))
    const restored = await a.load()
    expect(restored.tasks[0]?.id).toBe(task.id)
    const second = produce(restored, s => moveToTrash(s,{kind:'task',id:task.id},expired,now))
    await a.save(second)
    vi.spyOn(Date,'now').mockReturnValue(now+retentionMs)
    const closed = await a.load()
    expect(closed.trash).toHaveLength(0)
    await a.save(closed)
    expect(await a.table('trash').count()).toBe(0)
  } finally {
    vi.restoreAllMocks()
    a.close()
    b.close()
    await a.delete()
  }
})

test('upgrades an existing v10 database without dropping canonical tasks or staged Notebook recovery', async () => {
  const a = new PlannerDB('trash-migration-' + key())
  const old = new Dexie(a.name)
  const stores = Object.fromEntries(a.tables.filter(t => t.name !== 'trash')
    .map(t => [t.name, [t.schema.primKey.src, ...t.schema.indexes.map(index => index.src)].join(',')]))
  const task = { ...newTask(first), title: 'Keep old task' }, note = makeNote('Blank note')
  const body = JSON.stringify(note.doc)
  old.version(10).stores(stores)
  try {
    await old.open()
    await old.table('settings').put({ id: 'local', value: defaults, revision: 1 })
    await old.table('tasks').put(task)
    await old.table('notes').put(note)
    await old.table('notebookDrafts').put({ noteId: note.id, owner: 'legacy', stamp: 'first', base: body, body, assets: [] })
    old.close()
    const data = await a.load()
    expect(data.tasks[0]?.id).toBe(task.id)
    expect(data.trash).toEqual([])
    expect((await a.listNotebookDrafts(note.id))[0]?.owner).toBe('legacy')
  } finally {
    old.close()
    a.close()
    await a.delete()
  }
})
