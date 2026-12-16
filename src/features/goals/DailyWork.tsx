import { useRef, useState } from 'react'
import { usePlanner } from '../../app/planner'
import { dayKey, offsetDay, parseDay, weekOf, formatDate, supportedDate } from '../../lib/date'
import { newTask, priorities, type Task } from '../../db/schema'
import { rowsFor, change, taskRows, prettyTime } from '../tasks/domain'
import { TaskList } from '../tasks/TaskList'
import { canRoll, isWork, rollWork } from './work-domain'
import { TaskMove } from '../tasks/TaskMove'
import { acceptTaskDateDrag, readTaskDateDrag } from '../tasks/task-date-drag'
import { canRescheduleTask, rescheduleTask } from '../tasks/reschedule'
import '../planning-detail.css'

const priorityPreference = 'lifeos.work.priority'
function readPriority(): Task['priority'] {
  try {
    const value = localStorage.getItem(priorityPreference)
    return priorities.find(p => p === value) ?? 'Normal'
  } catch { return 'Normal' }
}

export function DailyWork({selected}:{selected:Date}) {
  const {state,write}=usePlanner()
  const quickTitle=useRef<HTMLInputElement>(null)
  const [day,setDay]=useState(dayKey(selected)),[mode,setMode]=useState<'Day'|'Week'>('Day'),[title,setTitle]=useState(''),[time,setTime]=useState(''),[priority,setPriority]=useState(readPriority),[project,setProject]=useState(''),[busy,setBusy]=useState(false)
  const date=parseDay(day)!, today=dayKey(new Date()), next=offsetDay(date,1), tomorrow=supportedDate(next)?dayKey(next):''
  const first=state.settings.weekStart==='Sunday'?0:state.settings.weekStart==='Saturday'?6:1
  const days=mode==='Day'?[date]:weekOf(date,first).filter(supportedDate)
  const rows=(key:string)=>rowsFor(state,key).filter(r=>isWork(state,r.task))
  const week = weekOf(date,first).filter(supportedDate)
  const weekRows = week.flatMap(d => rows(dayKey(d)))
  const preview = Array.from({ length: 7 }, (_, i) => offsetDay(date, i + 1)).filter(supportedDate)
  const choosePriority = (value: Task['priority']) => {
    setPriority(value)
    try { localStorage.setItem(priorityPreference, value) } catch { /* Works for this visit. */ }
  }
  const overdue=taskRows(state,'Overdue',date).filter(r=>isWork(state,r.task))
  const move=(ids:string[],target:string)=>void write(d=>{rollWork(d,ids,target)})
  async function add(){if(busy||!title.trim())return;setBusy(true);const ok=await write(d=>{const t={...newTask(day),title:title.trim(),category:'Work',time,priority};change(d,project?{...t,projectId:project,column:'To do'}:t)});if(ok){setTitle('');setTime('')}setBusy(false)}
  const carried=overdue.filter(r=>canRoll(state,r.task.id,day)).map(r=>r.task.id)
  return <div className="daily-work flow"><div className="surface panel"><div className="bar"><div className="switches">{(['Day','Week'] as const).map(m=><button key={m} aria-pressed={mode===m} onClick={()=>setMode(m)}>{m}</button>)}</div><div className="line"><button className="button" aria-label="Previous work period" onClick={()=>{const d=offsetDay(date,mode==='Day'?-1:-7);if(supportedDate(d))setDay(dayKey(d))}}>‹</button><input aria-label="Work date" type="date" value={day} onChange={e=>{if(parseDay(e.target.value))setDay(e.target.value)}}/><button className="button" aria-label="Next work period" onClick={()=>{const d=offsetDay(date,mode==='Day'?1:7);if(supportedDate(d))setDay(dayKey(d))}}>›</button><button className="button" onClick={()=>setDay(today)}>Today</button></div></div><form className="work-quick" onSubmit={e=>{e.preventDefault();void add()}}><label>Work task<input ref={quickTitle} required maxLength={160} placeholder="What needs to get done?" value={title} onChange={e=>setTitle(e.target.value)}/></label><label>Time<input type="time" value={time} onChange={e=>setTime(e.target.value)}/>{time && <small>{prettyTime(time,state.settings)}</small>}</label><fieldset className="work-priorities"><legend>Priority</legend><div className="switches">{priorities.map(p=><button type="button" key={p} onClick={()=>choosePriority(p)} aria-pressed={priority===p}>{p==='Normal'?'Medium':p}</button>)}</div></fieldset><label>Project<select value={project} onChange={e=>setProject(e.target.value)}><option value="">None</option>{state.projects.filter(p=>p.status!=='Archived').map(p=><option key={p.id} value={p.id}>{p.title}</option>)}</select></label><button className="button dark" disabled={busy}>Add work task</button></form></div>
    <div className={mode==='Week'?'work-week':'flow'}>{days.map(d=>{const key=dayKey(d), list=rows(key), done=list.filter(r=>r.completed).length, targetDate=offsetDay(d,1),target=supportedDate(targetDate)?dayKey(targetDate):'', eligible=list.filter(r=>target&&canRoll(state,r.task.id,target)).map(r=>r.task.id);return <article className="surface panel work-planning-day" data-work-date={key} key={key}
      onDragOver={acceptTaskDateDrag}
      onDrop={event => {
        const data = readTaskDateDrag(event)
        if (!data || data[1] === key) return
        event.preventDefault()
        void write(s => {
          const task = s.tasks.find(t => t.id === data[0])
          if (!task || !isWork(s, task)) throw Error('Only work tasks can be moved into this planner.')
          rescheduleTask(s, ...data, key)
        })
      }}>
      <div className="line"><h2>{formatDate(d,{weekday:'long',month:'short',day:'numeric'})}</h2><button className="button" aria-label={'Plan task on ' + key} onClick={() => { setDay(key); quickTitle.current?.focus() }}>Add task</button></div>
      <small>{done}/{list.length} complete · {list.filter(r=>!r.completed && (r.checked.length || (r.task.column && !['To do','Done'].includes(r.task.column)))).length} in progress</small>
      {mode === 'Week' && <small className="work-priority-summary">{priorities.map(p => <span key={p}>{p === 'Normal' ? 'Medium' : p} {list.filter(r => r.task.priority === p).length}</span>)}</small>}<progress max={list.length||1} value={done} aria-label="Daily work progress"/>{!list.length&&<p className="hint">No work tasks scheduled.</p>}<TaskList rows={list}/>{mode === 'Week' && list.filter(r=>canRescheduleTask(state,r.task)).map(row=><div className="work-move-row" key={row.task.id}><small>{row.task.title}</small><TaskMove row={row}/></div>)}{!!eligible.length&&<div className="work-roll"><button className="button" onClick={()=>move(eligible,target)}>Move unfinished to next day ({eligible.length})</button>{list.filter(r=>eligible.includes(r.task.id)).map(r=><button key={r.task.id} className="text-button" onClick={()=>move([r.task.id],target)}>Move {r.task.title} to next day</button>)}</div>}</article>})}</div>
    <article className="surface panel"><div className="line"><h2>Carried over</h2><button className="button" disabled={!carried.length} onClick={()=>move(carried,day)}>Move all eligible to selected day ({carried.length})</button></div><p className="hint">Unfinished tasks before {day}. Recurring tasks stay on their original schedule; edit their series explicitly.</p>{!overdue.length&&<p>No unfinished work before this day.</p>}<TaskList rows={overdue} detail/>{overdue.filter(r=>carried.includes(r.task.id)).map(r=><button key={r.task.id} className="text-button" onClick={()=>move([r.task.id],day)}>Move {r.task.title} to selected day</button>)}</article>
    {mode==='Day' && <div className="work-day-outlook">
      <article className="surface panel"><h2>Selected week</h2><p>{weekRows.filter(r => r.completed).length}/{weekRows.length} work tasks complete</p><button className="button" onClick={()=>setMode('Week')}>Open week view</button></article>
      <article className="surface panel"><h2>Next seven days</h2><ul>{preview.map(d=>{const key=dayKey(d),list=rows(key);return <li key={key}><button className="text-button" onClick={()=>setDay(key)}>{formatDate(d,{weekday:'short',month:'short',day:'numeric'})}</button> <small>{list.filter(r=>r.completed).length}/{list.length} complete</small></li>})}</ul></article>
    </div>}
    {mode==='Day'&&tomorrow&&<p className="hint">Next day: {tomorrow}. Moving tasks preserves their IDs and subtask progress.</p>}</div>
}
