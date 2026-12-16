import goalTrail from '../../art/goal-trail.svg'
import { moveToTrash } from '../../db/trash'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { usePlanner } from '../../app/planner'
import { Dialog } from '../../components/Dialog'
import type { Goal } from '../../db/goals'
import { dayKey } from '../../lib/date'
import { newGoal, progress } from './domain'
const statuses = ['Active', 'On hold', 'Completed', 'Archived'] as const
function GoalEditor({ initial, close }: { initial: Goal; close: () => void }) {
  const { state, write, error } = usePlanner()
  const [g, set] = useState(initial), [busy, setBusy] = useState(false)
  const patch = (value: Partial<Goal>) => set(old => ({ ...old, ...value }))
  const [confirm, ask] = useState(false)
  const [reorderMessage, setReorderMessage] = useState('')
  const [existing] = useState(() => state.goals.some(x => x.id === initial.id))
  function moveMilestone(index: number, delta: number) {
    const destination = index + delta
    if (destination < 0 || destination >= g.milestones.length) return
    const milestones = [...g.milestones]
    const [moved] = milestones.splice(index, 1)
    if (!moved) return
    milestones.splice(destination, 0, moved)
    patch({ milestones })
    setReorderMessage(`Milestone moved to position ${destination + 1} of ${milestones.length}. Save to keep this order.`)
  }
  async function save(remove = false) {
    if (busy) return
    setBusy(true)
    const ok = await write(d => {
      const current = d.goals.find(x => x.id === g.id)
      if (existing && !current) throw Error('This goal no longer exists.')
      if (existing && !remove && JSON.stringify(current) !== JSON.stringify(initial))
        throw Error('This goal changed in another edit. Reopen it before saving to preserve the latest milestones and links.')
      if (remove) moveToTrash(d, { kind: 'goal', id: g.id }, crypto.randomUUID())
      else if (existing) d.goals = d.goals.map(x => x.id === g.id ? g : x)
      else d.goals.push(g)
    })
    if (ok) close(); else setBusy(false)
  }
  return <Dialog title={confirm ? 'Delete goal?' : existing ? 'Edit goal' : 'New goal'} onDismiss={() => { if (!busy) close() }}>
    {confirm ? <><p>Move this goal and its milestones to Trash for 30 days? Linked tasks and habits will remain.</p><div className="actions"><button className="button" onClick={() => ask(false)}>Cancel</button><button className="button dark" disabled={busy} onClick={() => void save(true)}>Confirm deletion</button></div></> : <form className="editor" onSubmit={e => { e.preventDefault(); void save() }}>
      <label className="wide">Goal name<input required maxLength={160} value={g.title} onChange={e => patch({title:e.target.value})}/></label>
      <label>Category<input maxLength={40} value={g.category} onChange={e => patch({category:e.target.value})}/></label>
      <label>Status<select value={g.status} onChange={e => patch({status:e.target.value as Goal['status']})}>{statuses.map(s=><option key={s}>{s}</option>)}</select></label>
      <label>Start date<input type="date" required value={g.start} onChange={e=>patch({start:e.target.value})}/></label>
      <label>Deadline<input type="date" min={g.start} value={g.deadline} onChange={e=>patch({deadline:e.target.value})}/></label>
      <label className="wide">Why this matters<textarea maxLength={5000} value={g.description} onChange={e=>patch({description:e.target.value})}/></label>
      <fieldset className="wide goal-fieldset"><legend>Milestones</legend>{g.milestones.map((m,i)=><div key={m.id} className="goal-milestone-edit"><label className="choice"><input type="checkbox" checked={m.done} onChange={e=>patch({milestones:g.milestones.map(x=>x.id===m.id?{...x,done:e.target.checked}:x)})}/>Done</label><input aria-label="Milestone title" required maxLength={160} value={m.title} onChange={e=>patch({milestones:g.milestones.map(x=>x.id===m.id?{...x,title:e.target.value}:x)})}/><input aria-label="Milestone date" type="date" value={m.date} onChange={e=>patch({milestones:g.milestones.map(x=>x.id===m.id?{...x,date:e.target.value}:x)})}/><div className="goal-step-actions"><button type="button" className="button" disabled={i===0||busy} aria-label={`Move milestone ${i+1} up`} onClick={()=>moveMilestone(i,-1)}>↑</button><button type="button" className="button" disabled={i===g.milestones.length-1||busy} aria-label={`Move milestone ${i+1} down`} onClick={()=>moveMilestone(i,1)}>↓</button><button type="button" className="text-button danger" onClick={()=>patch({milestones:g.milestones.filter(x=>x.id!==m.id)})}>Remove</button></div></div>)}<p role="status" className="hint">{reorderMessage}</p><button className="button" type="button" disabled={g.milestones.length>=100} onClick={()=>patch({milestones:[...g.milestones,{id:crypto.randomUUID(),title:'',date:'',done:false}]})}>Add milestone</button></fieldset>
      <fieldset className="wide goal-fieldset"><legend>Supporting tasks and habits</legend><p className="hint">Links help you find supporting actions. Only milestones determine goal progress.</p>
      <label>Link a task<select value="" onChange={e=>{if(e.target.value)patch({taskIds:[...g.taskIds,e.target.value]})}} disabled={g.taskIds.length>=100}><option value="">Choose a task</option>{state.tasks.filter(t=>!g.taskIds.includes(t.id)).map(t=><option value={t.id} key={t.id}>{t.title} · {t.date}</option>)}</select></label>
      {g.taskIds.map(id=><div className="line" key={id}><span>{state.tasks.find(t=>t.id===id)?.title??'Unavailable task'}</span><button type="button" className="text-button" onClick={()=>patch({taskIds:g.taskIds.filter(x=>x!==id)})}>Unlink</button></div>)}
      <label>Link a habit or routine<select value="" onChange={e=>{if(e.target.value)patch({habitIds:[...g.habitIds,e.target.value]})}} disabled={g.habitIds.length>=100}><option value="">Choose a habit</option>{state.habits.filter(h=>!g.habitIds.includes(h.id)).map(h=><option value={h.id} key={h.id}>{h.title}</option>)}</select></label>
      {g.habitIds.map(id=><div className="line" key={id}><span>{state.habits.find(h=>h.id===id)?.title??'Unavailable habit'}</span><button type="button" className="text-button" onClick={()=>patch({habitIds:g.habitIds.filter(x=>x!==id)})}>Unlink</button></div>)}
      </fieldset><div className="wide actions">{existing&&<button type="button" className="danger text-button" onClick={()=>ask(true)}>Delete goal</button>}<button className="button dark" disabled={busy}>Save goal</button></div>
    </form>}{error&&<p role="alert">{error}</p>}
  </Dialog>
}
export function Goals({ selected }: {selected:Date}) {
  const {state,write}=usePlanner(), [params]=useSearchParams()
  const [filter,setFilter]=useState('All'),[query,setQuery]=useState(''),[editor,setEditor]=useState<Goal|null>(null)
  const [milestoneSave, setMilestoneSave] = useState<'idle' | 'saving' | 'saved' | 'failed'>('idle')
  async function saveMilestone(goalId: string, milestoneId: string, done: boolean) {
    setMilestoneSave('saving')
    const ok = await write(d => {
      const target = d.goals.find(g => g.id === goalId)?.milestones.find(m => m.id === milestoneId)
      if (!target) throw Error('This milestone no longer exists.')
      target.done = done
    })
    setMilestoneSave(ok ? 'saved' : 'failed')
  }
  const focus=params.get('goal')
  const visible=state.goals.filter(g=>(filter==='All'||g.status===filter)&&(!focus||g.id===focus)&&`${g.title} ${g.category} ${g.description}`.toLowerCase().includes(query.trim().toLowerCase()))
  const active=state.goals.filter(g=>g.status==='Active').length, complete=state.goals.filter(g=>g.status==='Completed').length
  return <section className="goals-page"><div className="page-title"><div><h1>Goals</h1><p className="hint">Make room for what matters most.</p></div><button className="button dark" onClick={()=>setEditor(newGoal(dayKey(selected)))}>+ New goal</button></div>
    <div className="surface panel goal-summary"><div><small>Active goals</small><strong>{active}</strong></div><div><small>Completed goals</small><strong>{complete}</strong></div><div><small>Milestones reached</small><strong>{state.goals.reduce((n,g)=>n+progress(g).done,0)}</strong></div></div>
    <div className="bar goal-filters"><div className="switches">{['All',...statuses].map(s=><button key={s} aria-pressed={filter===s} onClick={()=>setFilter(s)}>{s}</button>)}</div><input type="search" aria-label="Search goals" placeholder="Search goals" value={query} onChange={e=>setQuery(e.target.value)}/>{focus&&<Link className="button" to="/goals">All goals</Link>}</div>
    <p role="status" className="hint">{milestoneSave==='saving'?'Saving milestone…':milestoneSave==='saved'?'Milestone saved locally.':milestoneSave==='failed'?'Milestone was not saved.':''}</p>
    {!visible.length&&<div className="surface empty"><img src={goalTrail} alt="" width={96} height={76} decoding="async"/><p>No matching goals. Add a goal or change the filter.</p></div>}
    <div className="tiles goal-grid">{visible.map(g=>{const p=progress(g)
      const taskIds=new Set(g.taskIds)
      const projectIds=new Set(state.tasks.filter(t=>taskIds.has(t.id)).map(t=>t.projectId).filter(Boolean))
      const supportingProjects=state.projects.filter(p=>projectIds.has(p.id))
      return <article className="surface panel goal-card" key={g.id}><div className="line"><span className="badge Sage">{g.category||'Personal'}</span><small>{g.status}</small></div><h2>{g.title}</h2><p>{g.description}</p><small>{g.deadline?'Target: '+g.deadline:'No deadline'}</small><div className="line"><strong className="goal-percent">{p.percent}%</strong><small>{p.done} of {p.total} milestones</small></div><progress value={p.percent} max={100} aria-label={`${g.title} progress`}/>
    <ul className="goal-milestones">{g.milestones.map(m=><li key={m.id}><label className="choice"><input type="checkbox" checked={m.done} disabled={milestoneSave==='saving'} onChange={e=>void saveMilestone(g.id,m.id,e.target.checked)}/><span className={m.done?'strike':''}>{m.title}</span></label>{m.date&&<small>{m.date}</small>}</li>)}</ul>
    {!!(g.taskIds.length+g.habitIds.length)&&<details><summary>Supporting actions ({g.taskIds.length+g.habitIds.length})</summary>{g.taskIds.map(id=>{const t=state.tasks.find(x=>x.id===id);return <div key={id}>{t?<Link to={'/tasks?date='+t.date}>{t.title}</Link>:<small>Unavailable task</small>}</div>})}{g.habitIds.map(id=>{const h=state.habits.find(x=>x.id===id);return <div key={id}>{h?<Link to={h.kind==='Habit'?'/habits':h.kind==='Tracker'?'/trackers':'/care'}>{h.title}</Link>:<small>Unavailable habit</small>}</div>})}</details>}
    {!!supportingProjects.length && <div className="goal-projects"><small>Projects from linked tasks</small>{supportingProjects.map(project=><Link key={project.id} to={'/work?project='+project.id}>{project.title}</Link>)}</div>}
    <button className="button" onClick={()=>setEditor(g)}>Edit goal</button></article>})}</div>{editor&&<GoalEditor key={editor.id} initial={editor} close={()=>setEditor(null)}/>}</section>
}
