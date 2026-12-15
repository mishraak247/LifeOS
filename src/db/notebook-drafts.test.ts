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
test('soft delete and same-ID restore fence older text and image editors but preserve committed drafts', async () => {
  const [a,b] = pair(), { initial, note, d } = await seed(a)
  const old = await a.getNotebookEpoch(note.id)
  const text = { ...d, owner: 'text-editor', assets: [] }
  expect(await a.stageNotebookDraft(d, old)).toBe(true)
  expect(await a.stageNotebookDraft(text, old)).toBe(true)
  await b.load()
  await b.save({ ...initial, notes: [{ ...note, trash: true }] })
  const inTrash = await b.getNotebookEpoch(note.id)
  expect(inTrash).not.toEqual(old)
  expect(await a.stageNotebookDraft({...d, stamp: 'while-deleted'}, old)).toBe(false)
  await b.save({ ...initial, notes: [note] })
  const restored = await b.getNotebookEpoch(note.id)
  expect(restored).not.toEqual(inTrash)
  expect(await a.stageNotebookDraft({...d, stamp: 'old-image'}, old)).toBe(false)
  expect(await a.stageNotebookDraft({...text, stamp: 'old-text'}, old)).toBe(false)
  expect((await b.listNotebookDrafts(note.id)).map(x => x.stamp)).toEqual(['first','first'])
  expect(await b.stageNotebookDraft({...text, owner: 'fresh', stamp: 'fresh'}, restored)).toBe(true)
  await expect(a.save({...initial, notes: [{...note, title:'Stale overwrite'}]})).rejects.toThrow(/another tab/i)
  expect((await b.load()).notes[0]?.title).toBe(note.title)
})
