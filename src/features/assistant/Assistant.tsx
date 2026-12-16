import { useState } from 'react'
import { Link } from 'react-router'
import { usePlanner } from '../../app/planner'
import { newTask, occurs } from '../../db/schema'
import { dayKey, offsetDay } from '../../lib/date'
import { rowsFor } from '../tasks/domain'
import { calendarDay } from '../modules'
import { completion, draftTitles, focusMinutes, priorities } from './domain'
import './assistant.css'

type Mode = 'Plan my day' | 'Review last 7 days' | 'Review goals' | 'Draft tasks'
const modes: Mode[] = ['Plan my day','Review last 7 days','Review goals','Draft tasks']
export function Assistant({ selected, presentation = 'page' }: { selected: Date; presentation?: 'page' | 'dock' }) {
  const { state, write, error } = usePlanner()
  const date = dayKey(selected)
  const [mode,setMode] = useState<Mode>('Plan my day')
  const [text,setText] = useState('')
  const [preview,setPreview] = useState<{ date: string; titles: string[] } | null>(null)
  const [message,setMessage] = useState('')
  const [busy,setBusy] = useState(false)
  const rows = rowsFor(state,date)
  const done = rows.filter(r=>r.completed).length
  const completedKeys = new Set(state.logs.filter(l=>l.completedAt).map(l=>`${l.taskId}:${l.date}`))
  const overdue = state.tasks.filter(t=>t.repeat==='none' && t.date<date && !completedKeys.has(`${t.id}:${t.date}`))
  const recommended = priorities([...overdue.map(t=>({...t,completed:false})),...rows.map(r=>({...r.task,date:r.date,completed:r.completed}))])
  const events = calendarDay(state,date)
  const from = dayKey(offsetDay(selected,-6))
  const start = offsetDay(selected,-6); start.setHours(0,0,0,0)
  const end = offsetDay(selected,1); end.setHours(0,0,0,0)
  const weekly = state.logs.filter(l=>l.completedAt && l.date>=from && l.date<=date).length
  const active = state.goals.filter(g=>g.status==='Active').sort((a,b)=>(a.deadline||'9999-99-99').localeCompare(b.deadline||'9999-99-99'))
  function review() {
    setMessage('');setPreview(null)
    try {setPreview({date,titles:draftTitles(text,rows.map(r=>r.task.title))})}
    catch(e) {setMessage(e instanceof Error?e.message:'Could not prepare draft.')}
  }
  async function confirm() {
    if (!preview || busy || preview.date!==date) return
    const approved = preview
    setBusy(true);setMessage('')
    const ok = await write(d=>{
      const titles = draftTitles(approved.titles.join('\n'),d.tasks.filter(t=>occurs(t,approved.date)).map(t=>t.title))
      if(d.tasks.length+titles.length>20000) throw Error('The task storage limit has been reached.')
      let order = d.tasks.reduce((n,t)=>Math.max(n,t.order+1),0)
      for(const title of titles) d.tasks.push({...newTask(approved.date),title,order:order++})
    },true)
    setBusy(false);setPreview(null)
    if(ok){setText('');setMessage(`${approved.titles.length} tasks added to ${approved.date}.`)}
    else setMessage('Nothing was confirmed saved. Review the error and prepare a new draft.')
  }
  return <section className="assistant-page flow">
    {presentation==='page' && <div className="page-title"><div><h1>LifeOS Assistant</h1><p className="hint">A little clarity for your day.</p></div><Link className="button" to={'/?date='+date}>Back to today</Link></div>}
    <div className="surface panel flow"><h2>Local planning assistant</h2><p>Uses simple, transparent rules on your planner records. No language model, external requests, account or API key. Suggestions are optional.</p><p className="hint">Reviewing {date}. Overdue suggestions include unfinished one-time tasks only; recurring tasks keep their schedules.</p><div className="assistant-modes" role="group" aria-label="Assistant actions">{modes.map(m=><button key={m} className={'button'+(mode===m?' dark':'')} aria-pressed={mode===m} disabled={busy} onClick={()=>{setMode(m);setPreview(null);setMessage('')}}>{m}</button>)}</div></div>
    {mode==='Plan my day' && <><div className="assistant-stats">{[['Tasks finished',`${done}/${rows.length}`],['Completion',rows.length?`${completion(done,rows.length)}%`:'—'],['One-time backlog',String(overdue.length)],['Calendar events',String(events.length)]].map(([label,value])=><div className="surface panel" key={label}><p className="hint">{label}</p><strong>{value}</strong></div>)}</div><div className="surface panel flow"><h2>Suggested priorities</h2><p className="hint">Earlier dates first, then priority and scheduled time. No tasks are moved or completed automatically.</p>{recommended.length?recommended.map(t=><div className="assistant-record" key={t.id+':'+t.date}><div><strong>{t.title}</strong><p className="hint">{t.date} · {t.priority}{t.time?' · '+t.time:''}</p></div><Link className="button" to={'/tasks?date='+t.date}>Tasks</Link></div>):<p>No unfinished tasks for this date or one-time backlog.</p>}<Link className="button" to={'/calendar?date='+date}>Review calendar</Link></div></>}
    {mode==='Review last 7 days' && <div className="surface panel flow"><h2>Seven-day review</h2><p className="hint">{from} through {date}, inclusive. Counts recorded task occurrences and completed focus sessions, not estimated productivity.</p><div className="assistant-stats"><div><p className="hint">Completed task occurrences</p><strong>{weekly}</strong></div><div><p className="hint">Completed focus minutes</p><strong>{focusMinutes(state.focusRuns,start.getTime(),end.getTime())}</strong></div></div><Link className="button" to="/timer">Focus history</Link></div>}
    {mode==='Review goals' && <div className="surface panel flow"><h2>Active goals</h2>{active.length?active.slice(0,20).map(g=>{const next=g.milestones.find(m=>!m.done);return <div className="assistant-record" key={g.id}><div><strong>{g.title}</strong><p className="hint">{g.deadline?'Deadline '+g.deadline+' · ':''}{next?'Next unchecked milestone: '+next.title:'Review your milestones'}</p></div><Link className="button" to={'/goals?goal='+g.id}>Open goal</Link></div>}):<p>No active goals yet.</p>}{active.length>20&&<Link to="/goals">See all goals</Link>}</div>}
    {mode==='Draft tasks' && <div className="surface panel flow"><h2>Draft tasks for {date}</h2><p>Write up to five task titles, one per line. Review the exact records before adding them. No AI text generation is used.</p><label className="flow">Task titles<textarea rows={5} maxLength={2000} value={text} disabled={busy} onChange={e=>{setText(e.target.value);setPreview(null);setMessage('')}}/></label><div><button className="button" disabled={busy||!text.trim()} onClick={review}>Review draft</button></div>{preview && <div className="assistant-preview flow"><h2>Confirm task creation</h2><p>{preview.titles.length} new one-time tasks · {preview.date} · Normal priority</p><ul>{preview.titles.map(t=><li key={t}>{t}</li>)}</ul>{preview.date!==date&&<p>Selected date changed. Review again before confirming.</p>}<div className="assistant-modes"><button className="button" disabled={busy} onClick={()=>setPreview(null)}>Cancel</button><button className="button dark" disabled={busy||preview.date!==date} onClick={()=>void confirm()}>{busy?'Saving…':'Confirm and add tasks'}</button></div></div>}<p role="status">{message}</p>{error&&<p role="alert">{error}</p>}</div>}
  </section>
}
