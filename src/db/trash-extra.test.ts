import { expect, test } from 'vitest'
import { blank, parseBackup, serialize, unexpiredPlanner, validate, type Appointment } from './schema'
import { moveToTrash, restoreTrash } from './trash'
import { retentionMs } from './trash-lifecycle'
import { newBoard, newLayer } from '../features/vision/domain'
import { makeNote } from '../features/living/templates'

const id=()=>crypto.randomUUID()
const event=():Appointment=>({id:id(),title:'Review',date:'2026-12-14',end:'2026-12-15',time:'',finish:'',category:'Personal',color:'Sage',location:'',description:'',repeat:'weekly',until:'',excluded:['2026-12-21']})
test('event series and independent moved copy remain distinct, with exclusions and IDs unchanged',()=>{
  const state=blank(), original=event(), moved={...event(),id:id(),date:'2026-12-22',end:'2026-12-22',repeat:'none' as const,excluded:[]}, entry=id()
  state.events.push(original,moved)
  moveToTrash(state,{kind:'event',id:original.id},entry)
  expect(state.events).toEqual([moved])
  const backup=parseBackup(serialize(state))
  restoreTrash(backup,entry)
  expect(validate(backup).events).toEqual([moved,original])
})
test('reminder restoration preserves snooze and completion state; duplicate live ID blocks it',()=>{
  const state=blank(), entry=id()
  const reminder={id:id(),title:'Synthetic reminder',date:'2026-12-14',time:'23:55',notes:'',snoozedUntil:Date.UTC(2026,11,15,0,5),completedAt:null}
  state.reminders.push(reminder)
  moveToTrash(state,{kind:'reminder',id:reminder.id},entry)
  const same={...reminder,completedAt:Date.UTC(2026,11,15,0,6),snoozedUntil:null}
  state.reminders.push(same)
  expect(()=>restoreTrash(state,entry)).toThrow(/already uses this ID/)
  expect(state.trash).toHaveLength(1)
  expect(state.reminders).toEqual([same])
  state.reminders=[]
  restoreTrash(state,entry)
  expect(validate(state).reminders).toEqual([reminder])
})
test('Vision Board Trash retains both referenced blobs until expiry, then prunes only the unshared image',()=>{
  const state=blank(), board=newBoard('Fictional board'), shared=id(), only=id(), entry=id(), now=Date.now()
  board.layers.push(newLayer('photo',0,shared),newLayer('photo',1,only))
  state.visionBoards.push(board)
  state.assets.push({id:shared,blob:new Blob(['share'],{type:'image/png'})},{id:only,blob:new Blob(['only'],{type:'image/png'})})
  state.notes.push({...makeNote('Blank note'),doc:{type:'doc',content:[{type:'image',attrs:{src:shared,alt:'Shared'}}]}})
  moveToTrash(state,{kind:'vision-board',id:board.id},entry,now)
  expect(validate(state).assets).toHaveLength(2)
  expect(unexpiredPlanner(state,now+retentionMs).assets.map(a=>a.id)).toEqual([shared])
  restoreTrash(state,entry,now+1)
  expect(validate(state).visionBoards[0]).toEqual(board)
})
