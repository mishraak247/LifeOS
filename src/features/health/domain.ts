import type { AdvancedTracker, Supplement, WorkoutPlan, WorkoutSession } from '../../db/health'
import { parseDay } from '../../lib/date'
export function trackerDay(t:AdvancedTracker,date:string) { return t.logs.find(l=>l.date===date) ?? {date,value:0,target:t.target,unit:t.unit} }
// Older imports without a start date keep the legacy active/archive policy.
export function trackerCountsOn(t: AdvancedTracker, date: string) {
  if (t.logs.some(l => l.date === date)) return true
  if (!t.start) return !t.archived
  if (date < t.start) return false
  const periods = t.inactivePeriods ?? []
  if (t.archived && !periods.some(p => p.until === null)) return false
  return !periods.some(p => p.from <= date && (p.until === null || date < p.until))
}

export function toggleTrackerArchive(t: AdvancedTracker, date: string) {
  if (!parseDay(date)) throw Error('Invalid archive date.')
  if (t.start) {
    const periods = t.inactivePeriods ?? []
    const latest = periods.at(-1)
    if (latest && date < (latest.until ?? latest.from)) throw Error('Archive date precedes the last status change.')
    if (!t.archived) t.inactivePeriods = [...periods, { from: date, until: null }]
    else if (latest?.until === null) t.inactivePeriods = [...periods.slice(0,-1), { ...latest, until: date }]
  }
  t.archived = !t.archived
}

export function recordTracker(t:AdvancedTracker,date:string,value:number) {
  if(!parseDay(date)||!Number.isFinite(value)||value<0||value>1e9) throw Error('Enter a valid nonnegative tracker value.')
  const old=trackerDay(t,date)
  t.logs=t.logs.filter(l=>l.date!==date)
  t.logs.push({...old,value})
}
export function supplementScheduled(s:Supplement,date:string) { const day=parseDay(date);return !!day&&!s.archived&&date>=s.start&&s.days.includes(day.getDay()) }
export function toggleSupplement(s:Supplement,date:string) {
  const previous=s.logs.find(l=>l.date===date)
  if(previous){if(s.stock+previous.quantity>1000000)throw Error('Stock limit exceeded.');s.stock+=previous.quantity;s.logs=s.logs.filter(l=>l.date!==date);return}
  if(!supplementScheduled(s,date))throw Error('No supplement scheduled for this date.')
  if(s.stock<s.quantity)throw Error('Insufficient recorded stock. Update inventory first.')
  s.stock-=s.quantity;s.logs.push({date,quantity:s.quantity})
}
export function refill(s: Supplement, quantity: number, date: string) {
  if (!parseDay(date)) throw Error('Choose a valid refill date.')
  if (!Number.isInteger(quantity) || quantity <= 0 || s.stock + quantity > 1000000)
    throw Error('Enter a valid whole-number refill quantity.')
  const history = s.refills ?? []
  if (history.length >= 20000) throw Error('Refill history is full.')
  const stockAfter = s.stock + quantity
  s.stock = stockAfter
  s.refills = [...history, { date, quantity, stockAfter }]
}
export function startWorkout(p:WorkoutPlan,date:string):WorkoutSession {
  if(!parseDay(date)||p.archived)throw Error('Choose an active plan and valid date.')
  return {id:crypto.randomUUID(),planId:p.id,title:p.title,date,notes:'',exercises:p.exercises.map(e=>({id:e.id,title:e.title,sets:Array.from({length:e.sets},()=>({reps:e.reps,weight:e.weight,minutes:e.minutes,done:false}))}))}
}
export function workoutProgress(s:WorkoutSession) {const sets=s.exercises.flatMap(e=>e.sets);return {done:sets.filter(x=>x.done).length,total:sets.length}}
