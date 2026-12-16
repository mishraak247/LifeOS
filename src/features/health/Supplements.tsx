import { ArchiveTrashButton } from '../../components/ArchiveTrashButton'
import { useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { usePlanner } from '../../app/planner'
import { Dialog } from '../../components/Dialog'
import type { Supplement } from '../../db/health'
import { dayKey, weekOf, formatDate, parseDay } from '../../lib/date'
import { refill, supplementScheduled, toggleSupplement } from './domain'
import { makeItem } from '../living/domain'

function SupplementEditor({initial,close}:{initial:Supplement;close:()=>void}) {
  const [v,set]=useState(initial),{write,error}=usePlanner()
  return <Dialog title="Supplement inventory" onDismiss={close}><form className="editor" onSubmit={async e=>{e.preventDefault();if(await write(d=>{const current=d.supplements.find(s=>s.id===v.id);if(current)Object.assign(current,{...v,logs:current.logs,refills:current.refills});else d.supplements.push(v)}))close()}}>
    <label className="wide">Name<input required maxLength={160} value={v.title} onChange={e=>set({...v,title:e.target.value})}/></label>
    <label>Inventory unit<input required disabled={v.logs.length>0||!!v.refills?.length} maxLength={40} value={v.unit} onChange={e=>set({...v,unit:e.target.value})}/></label>
    {(['stock','quantity','low'] as const).map(k=><label key={k}>{({stock:'Stock on hand',quantity:'Units used per recorded entry',low:'Low stock alert at'})[k]}<input required type="number" min={k==='quantity'?1:0} max="1000000" step="1" value={v[k]} onChange={e=>set({...v,[k]:e.target.valueAsNumber})}/></label>)}
    <label>Start date<input required type="date" value={v.start} onChange={e=>set({...v,start:e.target.value})}/></label><label>Reminder time (in app)<input type="time" value={v.time} onChange={e=>set({...v,time:e.target.value})}/></label>
    <fieldset className="wide"><legend>Scheduled weekdays</legend><div className="checks">{['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map((d,i)=><button key={d} type="button" aria-pressed={v.days.includes(i)} onClick={()=>set({...v,days:v.days.includes(i)?v.days.filter(n=>n!==i):[...v.days,i]})}>{d}</button>)}</div></fieldset>
    <label className="wide">Personal notes<textarea maxLength={5000} value={v.notes} onChange={e=>set({...v,notes:e.target.value})}/></label><p className="hint wide">Record your own established schedule; this tool does not recommend products or dosages. Inventory uses whole units. Editing stock is a manual correction.</p><button className="button dark wide" disabled={!v.days.length}>Save supplement</button>{error&&<p role="alert">{error}</p>}</form></Dialog>
}
export function Supplements({selected,today}:{selected:Date;today:Date}) {
  const {state,write,error,setError}=usePlanner(),[,setParams]=useSearchParams(),[editor,setEditor]=useState<Supplement|null>(null),[archived,setArchived]=useState(false),[restock,setRestock]=useState<{id:string;quantity:string}|null>(null),[shopping,setShopping]=useState<{id:string;list:string}|null>(null)
  const submitting = useRef(false), [savingRefill,setSavingRefill] = useState(false)
  async function saveRefill() {
    if (!restock || submitting.current) return
    submitting.current = true
    setSavingRefill(true)
    try {
      if (await write(d => {
        const s = d.supplements.find(x => x.id === restock.id)
        if (!s) throw Error('This inventory item is no longer available.')
        refill(s, Number(restock.quantity), dayKey(today))
      })) setRestock(null)
    } finally {
      submitting.current = false
      setSavingRefill(false)
    }
  }
  const date=dayKey(selected), first={Monday:1,Sunday:0,Saturday:6}[state.settings.weekStart], active=state.supplements.filter(s=>supplementScheduled(s,date)), done=active.filter(s=>s.logs.some(l=>l.date===date)).length
  const timeGroups = [
    { label:'Morning', includes:(time:string)=>time !== '' && time < '12:00' },
    { label:'Afternoon', includes:(time:string)=>time >= '12:00' && time < '17:00' },
    { label:'Evening', includes:(time:string)=>time >= '17:00' },
    { label:'No time set', includes:(time:string)=>time === '' },
  ]
  function setRecorded(id: string, desired: boolean) {
    void write(draft => {
      const item = draft.supplements.find(s => s.id === id)
      if (!item || (item.archived && desired)) throw Error('This supplement is no longer active.')
      if (item.logs.some(log => log.date === date) === desired) return
      if (desired && date > dayKey(today)) throw Error('Choose today or an earlier date.')
      toggleSupplement(item, date)
    })
  }
  return <section className="health-module"><div className="page-title"><div><h1>Supplements</h1><p className="hint">Your personal schedule and stock, stored locally.</p></div><button className="button dark" onClick={()=>setEditor({id:crypto.randomUUID(),title:'',unit:'units',stock:0,quantity:1,low:0,days:[0,1,2,3,4,5,6],start:date,time:'',notes:'',archived:false,logs:[]})}>+ Add supplement</button></div><div className="bar"><input aria-label="Supplement date" type="date" value={date} onChange={e=>{if(parseDay(e.target.value))setParams({date:e.target.value})}}/><label className="choice"><input type="checkbox" checked={archived} onChange={e=>setArchived(e.target.checked)}/>Archived</label></div><div className="surface panel health-summary"><strong className="health-number">{done}/{active.length}</strong><span>Scheduled entries recorded</span><span>{state.supplements.filter(s=>!s.archived&&s.stock<=s.low).length} low stock</span></div>{!archived && <section className="surface panel health-card supplement-agenda" aria-labelledby="supplements-due-title">
    <h2 id="supplements-due-title">Supplement schedule</h2>
    {error&&!editor&&!restock&&!shopping&&<p role="alert">{error}</p>}
    <p className="hint">{date === dayKey(today) ? 'Today' : formatDate(selected,{dateStyle:'medium'})} · {done} of {active.length} scheduled entries recorded</p>
    {active.length ? timeGroups.map(group=>{
      const matches = active.filter(s=>group.includes(s.time)).sort((a,b)=>a.time.localeCompare(b.time)||a.title.localeCompare(b.title))
      if(!matches.length)return null
      return <div className="supplement-agenda-group" key={group.label}><h3>{group.label}</h3><ul>{matches.map(s=>{
        const recorded=s.logs.some(log=>log.date===date)
        const canRecord=date<=dayKey(today)&&s.stock>=s.quantity
        return <li className="line" key={s.id}><span><strong>{s.title}</strong>{s.time&&<small>{s.time}</small>}</span><button type="button" className="button" aria-label={recorded?'Undo '+s.title+' entry':'Record '+s.title+' entry'} disabled={!recorded&&!canRecord} onClick={()=>setRecorded(s.id,!recorded)}>{recorded?'Undo entry':'Record entry'}</button></li>
      })}</ul></div>
    }) : <p>No supplements scheduled on this date.</p>}
  </section>}<h2 className="supplement-inventory-title">{archived?'Archived supplements':'All supplements and stock'}</h2><div className="health-grid">{state.supplements.filter(s=>s.archived===archived).map(s=>{const recorded=s.logs.find(l=>l.date===date),scheduled=supplementScheduled(s,date);return <article className="surface panel health-card" key={s.id}><div className="line"><span className="badge Sage">{s.stock<=s.low?'Low stock':'Inventory'}</span><button className="text-button" onClick={()=>setEditor(s)}>Edit</button></div><h2>{s.title}</h2><strong className="health-number">{s.stock} <small>{s.unit} left</small></strong><small>{s.time?'Reminder '+s.time:'No reminder time'} · {s.quantity} units per entry</small><label className="choice"><input type="checkbox" checked={!!recorded} disabled={!recorded&&(!scheduled||date>dayKey(today)||s.stock<s.quantity)} onChange={event=>setRecorded(s.id,event.target.checked)}/>{recorded?`Recorded (${recorded.quantity} units)`:'Record scheduled entry'}</label>{!recorded&&!scheduled&&<small>Not scheduled for this day.</small>}{s.stock<s.quantity&&!recorded&&<small>Not enough recorded stock.</small>}<div className="health-week">{weekOf(selected,first).map(d=><div key={dayKey(d)} className={s.logs.some(l=>l.date===dayKey(d))?'reached':''}><small>{formatDate(d,{weekday:'short'})}</small><strong>{s.logs.some(l=>l.date===dayKey(d))?'✓':'–'}</strong></div>)}</div><div className="actions"><button className="button" onClick={()=>{setError('');setRestock({id:s.id,quantity:''})}}>Refill</button><button className="button" disabled={!state.lists.some(l=>!l.archived)} onClick={()=>setShopping({id:s.id,list:state.lists.find(l=>!l.archived)?.id??''})}>Add to shopping</button></div><details><summary>Refill history ({s.refills?.length ?? 0})</summary>{s.refills?.length ? <ol>{s.refills.slice(-20).reverse().map((entry,i)=><li key={i}><time dateTime={entry.date}>{entry.date}</time>: +{entry.quantity} {s.unit} ({entry.stockAfter} on hand after refill)</li>)}</ol> : <p className="hint">No refills recorded in history.</p>}{(s.refills?.length ?? 0)>20&&<p className="hint">Showing the latest 20 entries. Backup retains the full history.</p>}</details><button className="text-button" onClick={()=>void write(d=>{const x=d.supplements.find(x=>x.id===s.id);if(x)x.archived=!x.archived})}>{s.archived?'Restore':'Archive'}</button>{s.archived&&<ArchiveTrashButton kind="supplement" id={s.id} title={s.title}/>}</article>})}</div>
    {!state.supplements.some(s=>s.archived===archived)&&<p className="surface panel hint">No supplements in this view.</p>}{editor&&<SupplementEditor initial={editor} key={editor.id} close={()=>setEditor(null)}/>}{restock&&<Dialog title="Record refill" onDismiss={()=>{setError('');setRestock(null)}}><form className="editor" onSubmit={e=>{e.preventDefault();void saveRefill()}}><label>Units added<input required type="number" min="1" max="1000000" value={restock.quantity} onChange={e=>setRestock({...restock,quantity:e.target.value})}/></label><p className="hint wide">Records stock added on {dayKey(today)}.</p><button className="button dark" disabled={savingRefill}>Save refill</button>{error&&<p role="alert">{error}</p>}</form></Dialog>}{shopping&&<Dialog title="Add to shopping list" onDismiss={()=>setShopping(null)}><form className="editor" onSubmit={async e=>{e.preventDefault();if(await write(d=>{const s=d.supplements.find(s=>s.id===shopping.id);if(!s||!d.lists.some(l=>l.id===shopping.list&&!l.archived))throw Error('Choose an available list.');if(!d.items.some(i=>i.listId===shopping.list&&!i.bought&&i.title.toLowerCase()===s.title.toLowerCase()))d.items.push({...makeItem(shopping.list),title:s.title,category:'Supplements',quantity:1,unit:'pack'})}))setShopping(null)}}><label>Shopping list<select value={shopping.list} onChange={e=>setShopping({...shopping,list:e.target.value})}>{state.lists.filter(l=>!l.archived).map(l=><option key={l.id} value={l.id}>{l.title}</option>)}</select></label><button className="button dark">Add item</button></form></Dialog>}</section>
}
