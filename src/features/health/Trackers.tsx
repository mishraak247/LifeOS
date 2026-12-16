import { ArchiveTrashButton } from '../../components/ArchiveTrashButton'
import { ChoiceTrackers } from './ChoiceTrackers'
import { isNumericTracker } from '../../db/health'
import { useState } from 'react'
import { usePlanner } from '../../app/planner'
import { Dialog } from '../../components/Dialog'
import type { AdvancedTracker } from '../../db/health'
import { dayKey, weekOf, formatDate } from '../../lib/date'
import { recordTracker, trackerDay, toggleTrackerArchive } from './domain'

function TrackerEditor({initial,close}:{initial:AdvancedTracker;close:()=>void}) {
  const [v,set]=useState(initial),{write,error}=usePlanner()
  return <Dialog title="Numeric tracker" onDismiss={close}><form className="editor" onSubmit={async e=>{e.preventDefault();if(await write(d=>{const current=d.advancedTrackers.filter(isNumericTracker).find(t=>t.id===v.id);if(current)Object.assign(current,{...v,logs:current.logs});else d.advancedTrackers.push(v)}))close()}}>
    <label className="wide">Name<input required maxLength={160} value={v.title} onChange={e=>set({...v,title:e.target.value})}/></label>
    <label>Type<select value={v.kind} onChange={e=>set({...v,kind:e.target.value as AdvancedTracker['kind']})}>{['Number','Hydration','Duration'].map(x=><option key={x}>{x}</option>)}</select></label>
    <label>Unit<input required disabled={v.logs.length>0} maxLength={40} value={v.unit} onChange={e=>set({...v,unit:e.target.value})}/></label>
    <label>Daily target<input required type="number" min="0.001" max="1000000000" step="any" value={v.target} onChange={e=>set({...v,target:e.target.valueAsNumber})}/></label>
    <label>Increment<input required type="number" min="0.001" max="1000000000" step="any" value={v.step} onChange={e=>set({...v,step:e.target.valueAsNumber})}/></label>
    <p className="hint wide">{v.start && <>Starts {v.start}. </>}Existing daily logs keep their original units and targets. Create another tracker to change measurement units.</p>
    <button className="button dark wide">Save tracker</button>{error&&<p role="alert">{error}</p>}</form></Dialog>
}
function TrackerCard({t,date,selected,first,edit}:{t:AdvancedTracker;date:string;selected:Date;first:number;edit:()=>void}) {
  const {write}=usePlanner(), log=trackerDay(t,date), [entry,setEntry]=useState(String(log.value))
  const save=(value:number)=>void write(d=>{const x=d.advancedTrackers.filter(isNumericTracker).find(x=>x.id===t.id);if(x)recordTracker(x,date,value)})
  const percent=Math.min(100,Math.round(log.value/log.target*100))
  return <article className="surface panel health-card"><div className="line"><span className="badge Sage">{t.kind}</span><button className="text-button" onClick={edit}>Edit</button></div><h2>{t.title}</h2><div className="line"><strong className="health-number">{log.value} <small>{log.unit}</small></strong><small>of {log.target} {log.unit}</small></div><progress value={percent} max={100} aria-label={`${t.title} daily progress`}/>
    {!t.archived&&<><div className="health-step"><button className="button" aria-label={`Decrease ${t.title}`} disabled={log.value===0||log.unit!==t.unit} onClick={()=>save(Math.max(0,Number((log.value-t.step).toFixed(6))))}>−</button><form onSubmit={e=>{e.preventDefault();save(Number(entry))}}><input aria-label={`${t.title} value`} required type="number" min="0" max="1000000000" step="any" value={entry} onChange={e=>setEntry(e.target.value)}/><button className="button">Set</button></form><button className="button" aria-label={`Increase ${t.title}`} disabled={log.unit!==t.unit||log.value+t.step>1e9} onClick={()=>save(Number((log.value+t.step).toFixed(6)))}>+</button></div>{t.kind==='Hydration'&&Number.isInteger(log.target/t.step)&&log.target/t.step<=16&&log.unit===t.unit&&<div className="health-drops">{Array.from({length:log.target/t.step},(_,i)=><button key={i} aria-label={`Set ${t.title} to ${(i+1)*t.step} ${log.unit}`} aria-pressed={log.value>=(i+1)*t.step} onClick={()=>save((i+1)*t.step)}>●</button>)}</div>}</>}
    <div className="health-week">{weekOf(selected,first).map(day=>{const l=t.logs.find(x=>x.date===dayKey(day));return <div key={dayKey(day)} className={l&&l.value>=l.target?'reached':''}><small>{formatDate(day,{weekday:'short'})}</small><strong>{l?l.value:'–'}</strong>{l&&<small>{l.unit}</small>}</div>})}</div>
    <button className="text-button" onClick={()=>void write(d=>{const x=d.advancedTrackers.filter(isNumericTracker).find(x=>x.id===t.id);if(x)toggleTrackerArchive(x,dayKey(new Date()))})}>{t.archived?'Restore tracker':'Archive tracker'}</button>
    {t.archived&&<ArchiveTrashButton kind="tracker" id={t.id} title={t.title}/>}
  </article>
}
const numericPresets = {
  Water: { title:'Water', kind:'Hydration', unit:'glasses', target:8, step:1 },
  Sleep: { title:'Sleep', kind:'Duration', unit:'hours', target:8, step:.5 },
  Reading: { title:'Reading', kind:'Number', unit:'pages', target:10, step:1 },
  Exercise: { title:'Exercise', kind:'Duration', unit:'minutes', target:30, step:5 },
} satisfies Record<string, Pick<AdvancedTracker, 'title'|'kind'|'unit'|'target'|'step'>>

export function NumericTrackers({selected}:{selected:Date}) {
  const {state}=usePlanner(), [editor,setEditor]=useState<AdvancedTracker|null>(null),[archived,setArchived]=useState(false)
  const date=dayKey(selected),first={Monday:1,Sunday:0,Saturday:6}[state.settings.weekStart]
  function open(preset?: keyof typeof numericPresets) {
    setEditor({id:crypto.randomUUID(), title:'', kind:'Number', unit:'count', target:1, step:1, logs:[], archived:false, start:date, ...(preset ? numericPresets[preset] : {})})
  }
  return <section className="health-module"><div className="page-title"><div><h1>Numeric trackers</h1><p className="hint">Log water, time or any measurable daily goal.</p></div><button className="button dark" onClick={()=>open()}>+ New numeric tracker</button></div>{!archived&&<div className="surface panel health-preset-group" role="group" aria-label="Numeric tracker presets"><p>Start with an editable preset</p><div className="actions">{(Object.keys(numericPresets) as (keyof typeof numericPresets)[]).map(name=><button key={name} className="button" onClick={()=>open(name)}>{name}</button>)}</div><p className="hint">Change the example target to suit you before saving.</p></div>}<label className="choice"><input type="checkbox" checked={archived} onChange={e=>setArchived(e.target.checked)}/>Show archived</label><div className="health-grid">{state.advancedTrackers.filter(isNumericTracker).filter(t=>t.archived===archived).map(t=><TrackerCard key={`${t.id}/${date}/${trackerDay(t,date).value}`} t={t} date={date} selected={selected} first={first} edit={()=>setEditor(t)}/>)}</div>{!state.advancedTrackers.filter(isNumericTracker).some(t=>t.archived===archived)&&<p className="surface panel hint">No {archived?'archived ':''}numeric trackers yet.</p>}{<ChoiceTrackers selected={selected} archived={archived} />}{editor&&<TrackerEditor key={editor.id} initial={editor} close={()=>setEditor(null)}/>}</section>
}
