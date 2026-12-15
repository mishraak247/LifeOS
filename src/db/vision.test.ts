import { expect, it } from 'vitest'
import Dexie from 'dexie'
import { blank, parseBackup, serialize, validate, newTask } from './schema'
import { PlannerDB } from './repository'
import { references } from './living'
import { newBoard, newLayer, moveLayer, resizeLayer, reorder, duplicateBoard, wrapText, angle } from '../features/vision/domain'
import { planMerge } from '../features/settings/merge'

it('clamps object movement and rotated resize; normalizes angles', () => {
  const l = newLayer('note', 0)
  expect(moveLayer(l,-1000,2000)).toMatchObject({x:0,y:780})
  expect(resizeLayer({...l,rotation:90},0,40).width).toBe(l.width+40)
  expect(angle(540)).toBe(-180)
})
it('reorders and duplicates without mutating original layer IDs', () => {
  const b=newBoard(); b.layers=[newLayer('note',0),newLayer('text',1)]
  expect(reorder(b.layers,b.layers[0]!.id,1)[1]).toBe(b.layers[0])
  const copy=duplicateBoard(b)
  expect(copy.id).not.toBe(b.id);expect(copy.layers[0]!.id).not.toBe(b.layers[0]!.id)
  expect(b.layers[0]!.kind).toBe('note')
})
it('bounds long captions and preserves Unicode code points', () => {
  expect(wrapText('hello world',5,2)).toEqual(['hello','world'])
  expect(wrapText('😀😀😀😀',2,1)).toEqual(['😀…'])
})
it('preserves vision boards in v5 JSON and accepts v4 backups without boards', () => {
  const s=blank();const b=newBoard();b.layers.push(newLayer('text',0));s.visionBoards.push(b)
  expect(parseBackup(serialize(s))).toEqual(s)
  const old=JSON.parse(serialize(blank()));old.version=4;delete old.planner.trash;delete old.planner.visionBoards
  expect(parseBackup(JSON.stringify(old))).toEqual(blank())
})
it('rejects duplicate layers, invalid transforms and dangling image references', () => {
  const b=newBoard(),s=blank(), l=newLayer('note',0)
  s.visionBoards=[{...b,layers:[l,l]}];expect(()=>validate(s)).toThrow()
  s.visionBoards=[{...b,layers:[{...l,width:0}]}];expect(()=>validate(s)).toThrow()
  s.visionBoards=[{...b,layers:[newLayer('photo',0,crypto.randomUUID())]}];expect(()=>validate(s)).toThrow()
})
it('keeps board image references and imports them with the selected board section', async () => {
  const incoming=blank(), b=newBoard(), id=crypto.randomUUID()
  incoming.assets.push({id,blob:new Blob([new Uint8Array([255,216,255])],{type:'image/jpeg'})})
  b.layers.push(newLayer('photo',0,id));incoming.visionBoards.push(b)
  expect(references(incoming).has(id)).toBe(true)
  const result=await planMerge(blank(),incoming,[9]);expect(result.images).toBe(1);expect(result.next.visionBoards).toEqual([b])
  expect((await planMerge(result.next,incoming,[9])).skipped).toBe(1)
  expect((await planMerge(blank(),incoming,[7])).images).toBe(0)
})
it('upgrades a v5 database and retains old task and money records', async () => {
  const name=crypto.randomUUID(),old=new Dexie(name)
  old.version(5).stores({tasks:'id,date,order,category,projectId',settings:'id',logs:'[taskId+date],taskId,date',products:'id',events:'id,date,end',projects:'id,deadline',habits:'id',checks:'[habitId+date],date',lists:'id,date',items:'id,listId',recipes:'id',meals:'id,date',notes:'id,folder,updated',folders:'id,parent',assets:'id',moneyEntries:'id,date,currency,billId',moneyBills:'id,start,currency',moneyBudgets:'id,month,currency'})
  const task={...newTask('2026-12-15'),title:'Preserved task'}, entry={id:crypto.randomUUID(),kind:'income' as const,title:'Salary',date:'2026-12-15',amount:5000,currency:'INR' as const,category:'Income',member:''}
  await old.table('tasks').add(task);await old.table('moneyEntries').add(entry);await old.table('settings').put({id:'local',revision:8,value:blank().settings});old.close()
  const db=new PlannerDB(name),state=await db.load()
  expect(state.tasks).toEqual([task]);expect(state.moneyEntries).toEqual([entry]);expect(state.visionBoards).toEqual([])
  const board=newBoard();board.layers.push(newLayer('text',0));await db.save({...state,visionBoards:[board]});db.close()
  const reopened=new PlannerDB(name);expect((await reopened.load()).visionBoards).toEqual([board]);await reopened.delete()
})
