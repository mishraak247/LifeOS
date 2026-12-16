import type { FocusRun } from '../../db/productivity'
import { dayKey,offsetDay,parseDay,weekOf,formatDate } from '../../lib/date'
type WeekStart='Monday'|'Sunday'|'Saturday'
export type BreakdownPeriod='Week'|'Month'
export function focusBreakdown(runs:readonly FocusRun[],today:string,weekStart:WeekStart,period:BreakdownPeriod) {
  const day=parseDay(today)
  if(!day)throw Error('Invalid report date.')
  const monthStart=new Date(day);monthStart.setDate(1)
  const nextMonth=new Date(monthStart);nextMonth.setMonth(nextMonth.getMonth()+1)
  const monthLength=offsetDay(nextMonth,-1).getDate()
  const dates=period==='Week'?weekOf(day,weekStart==='Monday'?1:weekStart==='Sunday'?0:6):Array.from({length:monthLength},(_,i)=>offsetDay(monthStart,i))
  const days=dates.map(date=>({key:dayKey(date),label:formatDate(date,period==='Week'?{weekday:'short'}:{day:'numeric'}),seconds:0}))
  const byDate=new Map(days.map(row=>[row.key,row]))
  const byTask=new Map<string,{key:string;label:string;seconds:number}>()
  let total=0
  for(const run of runs) {
    if(run.mode!=='Focus'||run.status!=='Completed'||run.ended===null)continue
    const date=dayKey(new Date(run.ended)),row=byDate.get(date)
    if(!row||date>today)continue
    row.seconds+=run.duration;total+=run.duration
    const key=run.taskId??'unlinked'
    const task=byTask.get(key)??{key,label:run.taskId?run.title:'Focus without a task',seconds:0}
    task.seconds+=run.duration;byTask.set(key,task)
  }
  return {days,tasks:[...byTask.values()].sort((a,b)=>b.seconds-a.seconds||a.label.localeCompare(b.label)),total}
}
export function focusDuration(seconds:number) {
  const hours=Math.floor(seconds/3600),minutes=Math.floor(seconds%3600/60),rest=seconds%60
  return [hours?hours+' h':'',minutes?minutes+' min':'',rest?rest+' s':''].filter(Boolean).join(' ')||'0 min'
}
