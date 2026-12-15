import type { Planner, TrashRecord } from './schema'

export type ArchivedKind = 'habit' | 'tracker' | 'supplement' | 'workout-plan' | 'principle'
type Payload = Extract<TrashRecord['payload'], {kind: ArchivedKind}>
// These records are plain JSON data. Copy from an Immer draft without retaining proxies.
const copy = <T>(row: T): T => JSON.parse(JSON.stringify(row)) as T
function archived<T extends {id:string;archived:boolean}>(rows:T[], id:string) {
  const row=rows.find(r=>r.id===id)
  if (!row?.archived) throw Error('Archive this record before moving it to Trash.')
  return copy(row)
}
function append<T extends {id:string;archived:boolean}>(rows:T[], row:T) {
  if (rows.some(r=>r.id===row.id)) throw Error('A record already uses this ID.')
  if (!row.archived) throw Error('Invalid archived recovery record.')
  rows.push(copy(row))
}
export function captureArchived(s:Planner,kind:ArchivedKind,id:string):Payload {
  switch(kind) {
    case 'habit': {
      const habit=archived(s.habits,id), checks=copy(s.checks.filter(c=>c.habitId===id))
      s.habits=s.habits.filter(r=>r.id!==id)
      s.checks=s.checks.filter(c=>c.habitId!==id)
      return {kind,habit,checks}
    }
    case 'tracker': {
      const tracker=archived(s.advancedTrackers,id)
      s.advancedTrackers=s.advancedTrackers.filter(r=>r.id!==id)
      return {kind,tracker}
    }
    case 'supplement': {
      const supplement=archived(s.supplements,id)
      s.supplements=s.supplements.filter(r=>r.id!==id)
      return {kind,supplement}
    }
    case 'workout-plan': {
      const plan=archived(s.workoutPlans,id)
      s.workoutPlans=s.workoutPlans.filter(r=>r.id!==id)
      return {kind,plan}
    }
    case 'principle': {
      const principle=archived(s.principles,id)
      s.principles=s.principles.filter(r=>r.id!==id)
      return {kind,principle}
    }
  }
}
export function restoreArchived(s:Planner,p:Payload) {
  switch(p.kind) {
    case 'habit': {
      const products=new Set(s.products.map(row=>row.id))
      if (p.habit.products?.some(id=>!products.has(id)) || p.habit.stepLinks?.some(link=>!products.has(link.product)))
        throw Error('Restore linked products before restoring this routine.')
      if (s.checks.some(c=>c.habitId===p.habit.id)) throw Error('Conflicting routine history.')
      append(s.habits,p.habit)
      s.checks.push(...copy(p.checks))
      break
    }
    case 'tracker': append(s.advancedTrackers,p.tracker); break
    case 'supplement': append(s.supplements,p.supplement); break
    case 'workout-plan': append(s.workoutPlans,p.plan); break
    case 'principle': append(s.principles,p.principle); break
  }
}
