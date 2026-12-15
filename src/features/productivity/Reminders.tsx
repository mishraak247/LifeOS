import { moveToTrash } from '../../db/trash'
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { usePlanner } from '../../app/planner'
import { Dialog } from '../../components/Dialog'
import type { Reminder } from '../../db/productivity'
import { dayKey } from '../../lib/date'
import { reminderDue, snoozeReminder } from './domain'
function ReminderEditor({initial,close}:{initial:Reminder;close:()=>void}){
  const {write}=usePlanner(),[v,set]=useState(initial)
  return <Dialog title="Reminder" onDismiss={close}><form className="editor" onSubmit={async e=>{e.preventDefault();if(await write(d=>{const old=d.reminders.find(x=>x.id===v.id);if(old){const moved=old.date!==v.date||old.time!==v.time;Object.assign(old,{title:v.title,date:v.date,time:v.time,notes:v.notes});if(moved)old.snoozedUntil=null}else d.reminders.push(v)}))close()}}><label className="wide">Title<input required maxLength={160} value={v.title} onChange={e=>set({...v,title:e.target.value})}/></label><label>Date<input required type="date" value={v.date} onChange={e=>set({...v,date:e.target.value})}/></label><label>Time<input required type="time" value={v.time} onChange={e=>set({...v,time:e.target.value})}/></label><label className="wide">Notes<textarea rows={3} maxLength={5000} value={v.notes} onChange={e=>set({...v,notes:e.target.value})}/></label><button className="button dark wide">Save reminder</button></form></Dialog>
}
function newReminder(selected:Date):Reminder {return {id:crypto.randomUUID(),title:'',date:dayKey(selected),time:'09:00',notes:'',snoozedUntil:null,completedAt:null}}
export function Reminders({selected}:{selected:Date}){
  const [params]=useSearchParams()
  const {state,write}=usePlanner(),[now,setNow]=useState(Date.now),[editor,setEditor]=useState<Reminder|null>(()=>params.has('new')?newReminder(selected):null),[filter,setFilter]=useState('Open'),[saving,setSaving]=useState(false),[saved,setSaved]=useState(false)
  useEffect(()=>{const tick=()=>setNow(Date.now());const timer=window.setInterval(tick,15000);document.addEventListener('visibilitychange',tick);return()=>{clearInterval(timer);document.removeEventListener('visibilitychange',tick)}},[])
  async function toggleCompletion(id:string){
    if(saving)return
    setSaving(true);setSaved(false)
    const ok=await write(d=>{const row=d.reminders.find(x=>x.id===id);if(row){row.completedAt=row.completedAt===null?Date.now():null;if(row.completedAt!==null)row.snoozedUntil=null}})
    setSaved(ok);setSaving(false)
  }
  async function snooze(id:string){
    if(saving)return
    setSaving(true);setSaved(false)
    const ok=await write(d=>{const row=d.reminders.find(x=>x.id===id);if(row)snoozeReminder(row,Date.now(),10)})
    setSaved(ok);setSaving(false)
  }
  const open=state.reminders.filter(r=>r.completedAt===null),due=open.filter(r=>reminderDue(r)<=now)
  const rows=state.reminders.filter(r=>filter==='Completed'?r.completedAt!==null:filter==='Due'?r.completedAt===null&&reminderDue(r)<=now:r.completedAt===null).toSorted((a,b)=>filter==='Completed'?(b.completedAt??0)-(a.completedAt??0):reminderDue(a)-reminderDue(b))
  return <section className="productivity-module"><div className="page-title"><div><h1>Reminders</h1><p className="hint">A local list of things to remember. No notifications while LifeOS is closed.</p></div><button className="button dark" onClick={()=>setEditor(newReminder(selected))}>+ New reminder</button></div><div className="flow">{['Open','Due','Completed'].map(f=><button className={'button '+(filter===f?'dark':'')} key={f} onClick={()=>setFilter(f)}>{f}{f==='Due'?` (${due.length})`:''}</button>)}</div><p role="status" className="hint">{saving?"Saving reminder…":saved?"Reminder saved locally.":""}</p><div className="surface panel">{!rows.length&&<p className="hint">No {filter.toLowerCase()} reminders.</p>}{rows.map(r=><div className="reminder-row" key={r.id} aria-current={params.get('reminder')===r.id?'true':undefined}><div><h2>{r.title}</h2><p className="hint">{new Date(reminderDue(r)).toLocaleString()}{r.completedAt===null&&reminderDue(r)<=now?' · Due':''}{r.snoozedUntil!==null?' · Snoozed':''}</p>{r.notes&&<p className="rule-description">{r.notes}</p>}{r.completedAt!==null&&<small>Completed {new Date(r.completedAt).toLocaleString()}</small>}</div><div className="flow"><button className="button" disabled={saving} onClick={()=>void toggleCompletion(r.id)}>{r.completedAt===null?'Complete':'Reopen'}</button>{r.completedAt===null&&<><button className="button" disabled={saving} onClick={()=>void snooze(r.id)}>Snooze 10 min</button><button className="text-button" onClick={()=>setEditor(r)}>Edit</button></>}<button className="text-button danger" onClick={()=>{if(confirm('Move this reminder to Trash for 30 days?'))void write(d=>moveToTrash(d,{kind:'reminder',id:r.id},crypto.randomUUID()))}}>Delete</button></div></div>)}</div>{editor&&<ReminderEditor key={editor.id} initial={editor} close={()=>setEditor(null)}/>}</section>
}
