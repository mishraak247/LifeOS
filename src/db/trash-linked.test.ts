// @vitest-environment node
import 'fake-indexeddb/auto'
import { expect, test, vi } from 'vitest'
import { produce } from 'immer'
import { blank, newTask, validate, unexpiredPlanner, parseBackup, serialize, type Project } from './schema'
import { makeNote } from '../features/living/templates'
import { moveToTrash, permanentlyRemove, restoreTrash } from './trash'
import { retentionMs } from './trash-lifecycle'
import { PlannerDB } from './repository'

const id = () => crypto.randomUUID()
const day = '2026-12-14'
const project = (): Project => ({ id: id(), title:'Release', date:day, deadline:'', status:'Active', icon:'Folder', color:'Lavender', notes:'', description:'', columns:['Backlog','To do','In progress','Done'] })
const imageDoc = (asset: string) => ({ type:'doc', content:[{type:'image',attrs:{src:asset,alt:'Synthetic'}}] })
test('project restore preserves edited surviving records, prior column and task history', () => {
  const data = blank(), p=project(), entry=id()
  const task={...newTask(day),title:'Linked task',projectId:p.id,column:'In progress'}
  const note={...makeNote('Blank note'),project:p.id,title:'Linked note'}
  data.projects.push(p); data.tasks.push(task); data.notes.push(note)
  data.logs.push({ taskId:task.id, date:day, completedAt:'2026-12-14T15:00:00.000Z', checked:[] })
  const trashed=produce(data,s=>moveToTrash(s,{kind:'project',id:p.id},entry))
  expect(trashed.tasks[0]?.projectId).toBeUndefined()
  expect(trashed.notes[0]?.project).toBeUndefined()
  const restored=produce(parseBackup(serialize(trashed)),s=>{
    s.notes[0]!.title='Edited while project was deleted'
    restoreTrash(s,entry)
  })
  expect(validate(restored).tasks[0]).toEqual(task)
  expect(restored.notes[0]).toMatchObject({project:p.id,title:'Edited while project was deleted'})
  expect(restored.logs).toEqual(data.logs)
})
test('project restore does not overwrite a task reassigned to another project', () => {
  const data=blank(), p=project(), other=project(), entry=id()
  data.projects.push(p,other)
  data.tasks.push({...newTask(day),title:'Task',projectId:p.id,column:'In progress'})
  moveToTrash(data,{kind:'project',id:p.id},entry)
  data.tasks[0]!.projectId=other.id
  data.tasks[0]!.column='Backlog'
  const before=structuredClone(data)
  expect(()=>restoreTrash(data,entry)).toThrow(/another project/)
  expect(data).toEqual(before)
})
test('folder restores nested records without dropping images; old separately trashed notes block folder capture', () => {
  const data=blank(), root=id(), child=id(), entry=id(), asset=id()
  data.folders.push({id:root,title:'Root'},{id:child,title:'Child',parent:root})
  data.assets.push({id:asset,blob:new Blob(['fixture'],{type:'image/png'})})
  const n={...makeNote('Blank note'),folder:child,doc:imageDoc(asset)}
  data.notes.push(n)
  const blocked={...data,notes:[{...n,trash:true}]}
  expect(()=>produce(blocked,x=>moveToTrash(x,{kind:'notebook-folder',id:root},entry))).toThrow(/already in Trash/)
  const deleted=produce(data,x=>moveToTrash(x,{kind:'notebook-folder',id:root},entry))
  expect(validate(deleted).notes[0]?.folder).toBeUndefined()
  expect(deleted.assets[0]?.id).toBe(asset)
  const restored=produce(deleted,x=>restoreTrash(x,entry))
  expect(validate(restored)).toEqual(validate(data))
})
test('expiry hides only owned notes and prunes only unshared images without reclassifying expired notes as legacy', () => {
  const data=blank(), entry=id(), shared=id(), solo=id(), now=Date.now()
  data.assets.push({id:shared,blob:new Blob(['shared'],{type:'image/png'})},{id:solo,blob:new Blob(['solo'],{type:'image/png'})})
  const note={...makeNote('Blank note'),doc:{type:'doc',content:[...imageDoc(shared).content,...imageDoc(solo).content]}}
  const keep={...makeNote('Blank note'),doc:imageDoc(shared)}
  const legacy={...makeNote('Blank note'),trash:true}
  data.notes.push(note,keep,legacy)
  moveToTrash(data,{kind:'notebook-note',id:note.id},entry,now)
  expect(unexpiredPlanner(data,now+retentionMs-1).notes).toHaveLength(3)
  const cleaned=unexpiredPlanner(data,now+retentionMs)
  expect(cleaned.notes.map(n=>n.id)).toEqual([keep.id,legacy.id])
  expect(cleaned.assets.map(a=>a.id)).toEqual([shared])
  expect(validate(cleaned).trash).toEqual([])
  const removed=produce(data,s=>permanentlyRemove(s,entry))
  expect(removed.notes.map(n=>n.id)).toEqual([keep.id,legacy.id])
})
test('database expires Notebook record, private draft and unshared image in the same successful write', async ()=>{
  const db=new PlannerDB('linked-trash-'+id()), note=makeNote('Blank note'), asset=id(), entry=id(), now=Date.now()
  try {
    const state=blank()
    state.notes.push({...note,doc:imageDoc(asset)})
    state.assets.push({id:asset,blob:new Blob(['fixture'],{type:'image/png'})})
    await db.save(state)
    const base=JSON.stringify(state.notes[0]!.doc)
    expect(await db.stageNotebookDraft({noteId:note.id,owner:'test',stamp:'first',base,body:base,assets:[]},await db.getNotebookEpoch(note.id))).toBe(true)
    await db.save(produce(await db.load(),s=>moveToTrash(s,{kind:'notebook-note',id:note.id},entry,now)))
    expect((await db.listNotebookDrafts(note.id)).length).toBe(1)
    vi.spyOn(Date,'now').mockReturnValue(now+retentionMs)
    const visible=await db.load()
    expect(visible.notes).toEqual([])
    expect(visible.assets).toEqual([])
    await db.save(visible)
    expect(await db.table('notes').count()).toBe(0)
    expect(await db.table('assets').count()).toBe(0)
    expect(await db.table('trash').count()).toBe(0)
    expect(await db.listNotebookDrafts(note.id)).toEqual([])
  } finally { vi.restoreAllMocks(); db.close(); await db.delete() }
})
