import { dayKey } from '../../lib/date'
import type { Drawing, FocusRun, Point, Reminder, Stroke } from '../../db/productivity'
export const emptyDrawing = (): Drawing => ({paper:'Blank',strokes:[]})
export function activeFocus(runs: readonly FocusRun[]) { return runs.find(r=>r.status==='Running'||r.status==='Paused') }
export function remainingSeconds(run: FocusRun, now: number) {
  return run.status==='Running' && run.deadline!==null ? Math.max(0,Math.min(run.remaining,Math.ceil((run.deadline-now)/1000))) : run.remaining
}
export function startFocus(id: string, mode: FocusRun['mode'], title: string, duration: number, now: number, taskId?: string): FocusRun {
  if(!Number.isInteger(duration)||duration<1||duration>14400||!title.trim())throw Error('Enter a title and a duration of up to four hours.')
  return {id,mode,title:title.trim(),...(taskId && mode === 'Focus' ? {taskId} : {}),duration,remaining:duration,started:now,deadline:now+duration*1000,ended:null,status:'Running'}
}
export function finishFocus(run: FocusRun, now: number) {
  if(run.status!=='Running'||remainingSeconds(run,now)!==0)throw Error('This session has not finished.')
  run.ended=Math.max(run.started,run.deadline??now);run.status='Completed';run.remaining=0;run.deadline=null
}
export function pauseFocus(run: FocusRun, now: number) {
  if(run.status!=='Running')return
  const left=remainingSeconds(run,now)
  if(!left){finishFocus(run,now);return}
  run.remaining=left;run.deadline=null;run.status='Paused'
}
export function resumeFocus(run: FocusRun, now: number) {
  if(run.status!=='Paused')return
  run.deadline=now+run.remaining*1000;run.status='Running'
}
export function cancelFocus(run: FocusRun, now: number) {
  if(run.status!=='Running'&&run.status!=='Paused')return
  if(run.status==='Running'&&remainingSeconds(run,now)===0){finishFocus(run,now);return}
  run.remaining=remainingSeconds(run,now);run.deadline=null;run.ended=Math.max(run.started,now);run.status='Cancelled'
}
export function reminderDue(r: Reminder) {
  const [y,m,d]=r.date.split('-').map(Number),[h,min]=r.time.split(':').map(Number)
  const local=new Date(0);local.setFullYear(y!,m!-1,d!);local.setHours(h!,min!,0,0)
  return Math.max(local.getTime(),r.snoozedUntil??0)
}
/** Open reminders belong to the effective local due day, not their original day. */
export function reminderDay(r: Reminder) {
  return dayKey(new Date(reminderDue(r)))
}
export function reminderClock(r: Reminder) {
  const date = new Date(reminderDue(r))
  return String(date.getHours()).padStart(2, '0') + ':' + String(date.getMinutes()).padStart(2, '0')
}
export function remindersForDay(reminders: readonly Reminder[], day: string) {
  return reminders.filter(r => r.completedAt === null && reminderDay(r) === day)
    .toSorted((a, b) => reminderDue(a) - reminderDue(b))
}
export function snoozeReminder(r: Reminder, now: number, minutes: number) {
  if(r.completedAt!==null||!Number.isInteger(minutes)||minutes<1||minutes>1440)throw Error('Cannot snooze this reminder.')
  r.snoozedUntil=Math.max(now,reminderDue(r))+minutes*60000
}
export function strokePath(s: Stroke) {
  const [first,...rest]=s.points
  if(!first)return ''
  return `M ${first[0]} ${first[1]}`+(rest.length?rest.map(p=>` L ${p[0]} ${p[1]}`).join(''):` L ${first[0]+0.01} ${first[1]}`)
}
function distance(p:Point,a:Point,b:Point) {
  const x=b[0]-a[0],y=b[1]-a[1],len=x*x+y*y,t=len?Math.max(0,Math.min(1,((p[0]-a[0])*x+(p[1]-a[1])*y)/len)):0
  return Math.hypot(p[0]-a[0]-t*x,p[1]-a[1]-t*y)
}
export function eraseAt(d:Drawing,p:Point):Drawing {
  const found=d.strokes.findLast(s=>s.points.some((a,i)=>distance(p,a,s.points[i+1]??a)<=s.width/2+10))
  return found?{...d,strokes:d.strokes.filter(s=>s.id!==found.id)}:d
}
