import { expect, test } from 'vitest'
import { blank, parseBackup, serialize, validate, type Planner } from './schema'
import { moveToTrash, restoreTrash } from './trash'
import { retentionMs } from './trash-lifecycle'
import type { ArchivedKind } from './trash-archived'
const id=()=>crypto.randomUUID()
const day='2026-12-15'
function sample(){
  const s=blank()
  const habit:Planner['habits'][number]={id:id(),title:'Routine',kind:'Morning',category:'Care',time:'',archived:true,steps:['Wash'],rules:[{from:day,days:[0,1,2,3,4,5,6],paused:false}]}
  const tracker:Planner['advancedTrackers'][number]={id:id(),title:'Water',kind:'Hydration',unit:'ml',target:100,step:10,archived:true,logs:[{date:day,value:50,target:100,unit:'ml'}]}
  const choice:Planner['advancedTrackers'][number]={id:id(),title:'Mood',kind:'Choice',archived:true,options:['Good','Low'],logs:[{date:day,selection:'Good'}]}
  const supplement:Planner['supplements'][number]={id:id(),title:'Inventory',unit:'units',stock:9,quantity:1,low:2,days:[2],start:day,time:'',notes:'',archived:true,logs:[{date:day,quantity:1}],refills:[{date:day,quantity:10,stockAfter:10}]}
  const plan:Planner['workoutPlans'][number]={id:id(),title:'Workout',notes:'',archived:true,exercises:[{id:id(),title:'Practice',sets:1,reps:5,weight:0,minutes:0}]}
  const principle:Planner['principles'][number]={id:id(),title:'Reflect',category:'Personal',description:'',archived:true,checks:[day]}
  s.habits=[habit];s.checks=[{habitId:habit.id,date:day,done:true,checked:['Wash']}]
  s.advancedTrackers=[tracker,choice];s.supplements=[supplement];s.workoutPlans=[plan];s.principles=[principle]
  s.workoutSessions=[{id:id(),planId:plan.id,title:'Independent history',date:day,notes:'',exercises:[{id:plan.exercises[0]!.id,title:'Practice',sets:[{reps:5,weight:0,minutes:0,done:true}]}]}]
  const targets:{kind:ArchivedKind;id:string}[]=[{kind:'habit',id:habit.id},{kind:'tracker',id:tracker.id},{kind:'tracker',id:choice.id},{kind:'supplement',id:supplement.id},{kind:'workout-plan',id:plan.id},{kind:'principle',id:principle.id}]
  return {s,targets,habit}
}
test('all six archived records round trip with owned history and without changing sessions',()=>{
  const {s,targets}=sample(), before=validate(s),now=Date.now()
  const keys=targets.map(()=>id())
  targets.forEach((t,i)=>moveToTrash(s,t,keys[i]!,now))
  expect(s.habits).toEqual([]);expect(s.checks).toEqual([]);expect(s.workoutSessions).toEqual(before.workoutSessions)
  expect(s.advancedTrackers).toEqual([]);expect(s.supplements).toEqual([]);expect(s.workoutPlans).toEqual([]);expect(s.principles).toEqual([])
  const text=serialize(s)
  const envelope=JSON.parse(text)
  expect(envelope.version).toBe(17)
  expect(()=>parseBackup(JSON.stringify({...envelope,version:16}))).toThrow(/version 17/)
  const restored=parseBackup(text)
  keys.forEach(key=>restoreTrash(restored,key,now+retentionMs-1))
  expect(validate(restored)).toEqual(before)
  expect(JSON.parse(serialize(restored)).version).toBe(16)
})
test('active record cannot enter archive-only Trash, and duplicate IDs or expiry block restoration',()=>{
  const {s,targets,habit}=sample(), now=Date.now(),key=id()
  habit.archived=false
  expect(()=>moveToTrash(s,targets[0]!,key,now)).toThrow(/Archive/)
  habit.archived=true
  moveToTrash(s,targets[0]!,key,now)
  s.habits.push({...habit,title:'Newer record'})
  const before=structuredClone(s)
  expect(()=>restoreTrash(s,key,now+1)).toThrow(/ID/)
  expect(s).toEqual(before)
  s.habits=[]
  expect(()=>restoreTrash(s,key,now+retentionMs)).toThrow(/expired/)
})
test('routine restoration requires its linked product, retains checks, and never replays stock',()=>{
  const {s,targets,habit}=sample(),now=Date.now(),key=id(),product=id()
  habit.products=[product];habit.stepLinks=[{step:'Wash',product}]
  s.products=[{id:product,title:'Soap',category:'Care',quantity:5,buy:false,notes:'',photo:''}]
  moveToTrash(s,targets[0]!,key,now)
  s.products=[]
  expect(()=>restoreTrash(s,key,now+1)).toThrow(/linked products/)
  expect(s.checks).toEqual([])
  s.products=[{id:product,title:'Soap',category:'Care',quantity:3,buy:false,notes:'',photo:''}]
  restoreTrash(s,key,now+2)
  expect(s.checks).toHaveLength(1)
  expect(s.products[0]?.quantity).toBe(3)
  expect(()=>validate(s)).not.toThrow()
})
