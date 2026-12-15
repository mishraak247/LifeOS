import { expect, it } from 'vitest'
import Dexie from 'dexie'
import { blank, parseBackup, serialize, validate } from './schema'
import { PlannerDB } from './repository'
import type { AdvancedTracker, Supplement, WorkoutPlan } from './health'
import { recordTracker, trackerDay, refill, toggleSupplement, supplementScheduled, startWorkout, workoutProgress } from '../features/health/domain'
import { planMerge } from '../features/settings/merge'
const date='2026-12-15'
const tracker=():AdvancedTracker=>({id:crypto.randomUUID(),title:'Water',kind:'Hydration',unit:'glass',target:8,step:1,archived:false,logs:[]})
const supplement=():Supplement=>({id:crypto.randomUUID(),title:'Personal supplement',unit:'unit',stock:5,quantity:2,low:1,start:date,time:'',days:[2],notes:'',archived:false,logs:[]})
const plan=():WorkoutPlan=>({id:crypto.randomUUID(),title:'Workout',notes:'',archived:false,exercises:[{id:crypto.randomUUID(),title:'Exercise',sets:2,reps:8,weight:0,minutes:0}]})
it('records one numeric value per day with historical target',()=>{const t=tracker();recordTracker(t,date,3);t.target=10;recordTracker(t,date,5);expect(t.logs).toHaveLength(1);expect(trackerDay(t,date)).toEqual({date,value:5,target:8,unit:'glass'});expect(()=>recordTracker(t,date,-1)).toThrow()})
it('consumes and restores the original stock quantity even after schedule changes',()=>{const s=supplement();toggleSupplement(s,date);expect(s.stock).toBe(3);s.quantity=1;s.archived=true;toggleSupplement(s,date);expect(s.stock).toBe(5);expect(s.logs).toHaveLength(0)})
it('rejects insufficient stock and unscheduled entries',()=>{const s=supplement();expect(supplementScheduled(s,'2026-12-16')).toBe(false);expect(()=>toggleSupplement(s,'2026-12-16')).toThrow();s.stock=1;expect(()=>toggleSupplement(s,date)).toThrow();expect(s.stock).toBe(1);expect(s.logs).toEqual([]);refill(s,3,date);expect(s.stock).toBe(4)})
it('snapshots workouts independent of subsequent plan changes',()=>{const p=plan(),s=startWorkout(p,date);p.exercises[0]!.reps=10;s.exercises[0]!.sets[0]!.done=true;expect(s.exercises[0]!.sets[0]!.reps).toBe(8);expect(workoutProgress(s)).toEqual({done:1,total:2})})
it('round trips health records and accepts v6 backups',()=>{const s=blank(),p=plan();s.workoutPlans.push(p);s.workoutSessions.push(startWorkout(p,date));s.advancedTrackers.push(tracker());s.supplements.push(supplement());expect(parseBackup(serialize(s))).toEqual(s);const old=JSON.parse(serialize(blank()));old.version=6;delete old.planner.trash;for(const k of ['advancedTrackers','supplements','workoutPlans','workoutSessions'])delete old.planner[k];expect(parseBackup(JSON.stringify(old))).toEqual(blank())})
it('rejects duplicate daily logs and invalid stock',()=>{const s=blank(),t=tracker(),sup=supplement();recordTracker(t,date,3);t.logs.push(t.logs[0]!);s.advancedTrackers.push(t);expect(()=>validate(s)).toThrow();s.advancedTrackers=[];sup.stock=-1;s.supplements.push(sup);expect(()=>validate(s)).toThrow()})
it('merges health records without duplicates',async()=>{const s=blank();s.advancedTrackers.push(tracker());s.supplements.push(supplement());s.workoutPlans.push(plan());const result=await planMerge(blank(),s,[11,12,13]);expect(result.next).toEqual(s);expect((await planMerge(result.next,s,[11,12,13])).skipped).toBe(3)})
it('migrates v7 and persists new health data',async()=>{const name=crypto.randomUUID(),old=new Dexie(name);old.version(7).stores({tasks:'id,date,order,category,projectId',settings:'id',logs:'[taskId+date],taskId,date',products:'id',events:'id,date,end',projects:'id,deadline',habits:'id',checks:'[habitId+date],date',lists:'id,date',items:'id,listId',recipes:'id',meals:'id,date',notes:'id,folder,updated',folders:'id,parent',assets:'id',moneyEntries:'id,date,currency,billId',moneyBills:'id,start,currency',moneyBudgets:'id,month,currency',visionBoards:'id',goals:'id,deadline,status'});await old.open();old.close();const db=new PlannerDB(name),s=await db.load();s.advancedTrackers.push(tracker());await db.save(s);db.close();const reopened=new PlannerDB(name);expect((await reopened.load()).advancedTrackers).toEqual(s.advancedTrackers);await reopened.delete()})
it('preserves legacy stock, records multiple same-day refills and round trips them',async()=>{
  const old=blank(),sup=supplement()
  old.supplements.push(sup)
  const imported=parseBackup(serialize(old))
  const restored=imported.supplements[0]!
  expect(restored.refills).toBeUndefined()
  refill(restored,3,date)
  refill(restored,1,date)
  expect(restored.refills).toEqual([{date,quantity:3,stockAfter:8},{date,quantity:1,stockAfter:9}])
  toggleSupplement(restored,date)
  expect(restored.stock).toBe(7)
  expect(restored.refills?.at(-1)?.stockAfter).toBe(9)
  expect(parseBackup(serialize(imported))).toEqual(imported)
  const name=crypto.randomUUID(),db=new PlannerDB(name)
  await db.load()
  await db.save(imported)
  db.close()
  const reopened=new PlannerDB(name)
  expect((await reopened.load()).supplements[0]).toEqual(restored)
  await reopened.delete()
})
it('rejects invalid refills without changing stock or history',()=>{
  const sup=supplement()
  refill(sup,2,date)
  const old=structuredClone(sup)
  for(const amount of [0,-1,1.25,1000000])expect(()=>refill(sup,amount,date)).toThrow()
  expect(()=>refill(sup,1,'2026-02-31')).toThrow()
  expect(sup).toEqual(old)
})
