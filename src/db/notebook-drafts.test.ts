// @vitest-environment node
import 'fake-indexeddb/auto'
import { afterEach, expect, test } from 'vitest'
import { PlannerDB } from './repository'
import type { NotebookDraft } from './notebook-drafts'
import { makeNote } from '../features/living/templates'

const stores: PlannerDB[] = []
function pair() {
  const name = 'nb-' + crypto.randomUUID()
  const a = new PlannerDB(name), b = new PlannerDB(name)
  stores.push(a, b)
  return [a, b] as const
}
afterEach(async () => {
  const rows = stores.splice(0)
  rows.forEach(x => x.close())
  for (const x of new Map(rows.map(x => [x.name, x])).values()) await x.delete()
})
async function seed(db: PlannerDB) {
  const initial = await db.load(), note = makeNote('Blank note')
  await db.save({ ...initial, notes: [note] })
  const base = JSON.stringify(note.doc)
  const d: NotebookDraft = {
    noteId: note.id, owner: 'owner-a', stamp: 'first', base,
    body: JSON.stringify({ type:'doc', content: [{ type: 'paragraph', content: [{type:'text',text:'Unsaved'}] }] }),
    assets: [{ id: crypto.randomUUID(), blob: new Blob(['stored bytes'], {type:'image/png'}) }],
  }
  return { initial, note, d }
}
test('per-owner draft image bytes survive a new connection, with compare-and-discard cleanup', async () => {
  const [a, b] = pair(), {note, d} = await seed(a)
  const fence = await a.getNotebookEpoch(note.id)
  expect(await a.stageNotebookDraft(d, fence)).toBe(true)
  expect(await b.stageNotebookDraft({...d, owner:'owner-b'}, fence)).toBe(true)
  a.close()
  const list = await b.listNotebookDrafts(note.id)
  expect(list.map(x=>x.owner).sort()).toEqual(['owner-a','owner-b'])
  expect(await list[0]?.assets[0]?.blob.text()).toBe('stored bytes')
  expect(await b.stageNotebookDraft({...d, stamp:'second'}, fence)).toBe(true)
  expect(await b.dropNotebookDraft(note.id, d.owner, d.stamp)).toBe(false)
  expect(await b.dropNotebookDraft(note.id, d.owner, 'second')).toBe(true)
  expect((await b.listNotebookDrafts(note.id)).map(x=>x.owner)).toEqual(['owner-b'])
})
test('delete fences a stale editor, and replacing data clears the draft even if the note ID is kept', async () => {
  const [a,b] = pair(), { initial, note, d } = await seed(a)
  const old = await a.getNotebookEpoch(note.id)
  expect(await a.stageNotebookDraft(d, old)).toBe(true)
  await a.save({ ...initial, notes: [] })
  expect(await b.listNotebookDrafts(note.id)).toEqual([])
  await a.save({ ...initial, notes: [note] })
  expect(await b.stageNotebookDraft(d, old)).toBe(false)
  const next = await b.getNotebookEpoch(note.id)
  expect(await b.stageNotebookDraft(d, next)).toBe(true)
  await a.save({ ...initial, notes: [note] }, { clearNotebookRecovery: true })
  expect(await b.listNotebookDrafts(note.id)).toEqual([])
  expect(await b.stageNotebookDraft(d, next)).toBe(false)
})
test('stale failed replacement neither purges recovery nor overwrites canonical records', async () => {
  const [a,b] = pair(), { initial, note, d } = await seed(a)
  await b.load()
  const valid = await a.getNotebookEpoch(note.id)
  expect(await a.stageNotebookDraft(d, valid)).toBe(true)
  expect(await b.stageNotebookDraft({...d, body:'invalid JSON'},valid)).toBe(false)
  await a.save({ ...initial, notes:[{...note,title:'canonical newer'}] })
  await expect(b.save({...initial,notes:[]}, {clearNotebookRecovery:true})).rejects.toThrow(/another tab/i)
  expect((await b.listNotebookDrafts(note.id)).map(x=>x.stamp)).toEqual([d.stamp])
  expect((await b.load()).notes[0]?.title).toBe('canonical newer')
})
