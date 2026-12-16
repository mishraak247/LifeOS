import { useMemo,useState } from 'react'
import type { FocusRun } from '../../db/productivity'
import { focusBreakdown,focusDuration,type BreakdownPeriod } from './focus-breakdown'
export function FocusBreakdown({runs,today,weekStart}:{runs:readonly FocusRun[];today:string;weekStart:'Monday'|'Sunday'|'Saturday'}) {
  const [period,setPeriod]=useState<BreakdownPeriod>('Week')
  const [group,setGroup]=useState<'By task'|'By day'>('By task')
  const result=useMemo(()=>focusBreakdown(runs,today,weekStart,period),[runs,today,weekStart,period])
  const rows=group==='By task'?result.tasks:result.days
  const max=Math.max(1,...rows.map(row=>row.seconds))
  return <article className="surface panel focus-breakdown" aria-labelledby="focus-breakdown-title">
    <div className="line"><h2 id="focus-breakdown-title">Where the time went</h2><strong>{focusDuration(result.total)}</strong></div>
    <div className="flow" role="group" aria-label="Focus breakdown period">{(['Week','Month'] as const).map(value=><button key={value} type="button" className={'button'+(period===value?' dark':'')} aria-pressed={period===value} onClick={()=>setPeriod(value)}>{value}</button>)}</div>
    <div className="flow" role="group" aria-label="Focus breakdown grouping">{(['By task','By day'] as const).map(value=><button key={value} type="button" className={'button'+(group===value?' dark':'')} aria-pressed={group===value} onClick={()=>setGroup(value)}>{value}</button>)}</div>
    <p className="hint">Completed focus time, grouped by local completion date. Breaks and cancelled sessions are excluded.</p>
    {!rows.length?<p>No completed focus sessions in this period.</p>:<div className="focus-breakdown-rows">{rows.map(row=><div className="focus-breakdown-row" key={row.key}><div><span>{row.label}</span><strong>{focusDuration(row.seconds)}</strong></div><progress max={max} value={row.seconds} aria-label={row.label+' focus time: '+focusDuration(row.seconds)}/></div>)}</div>}
  </article>
}
