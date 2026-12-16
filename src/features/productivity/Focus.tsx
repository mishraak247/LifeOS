import { DeadlineTimer } from './DeadlineTimer'
import { PomodoroPresets, Stopwatch } from './FocusControls'
import { FocusBreakdown } from './FocusBreakdown'
import { defaultPhaseMinutes, phaseModes } from './focus-clock'
import { FocusWorkspace } from './FocusWorkspace'
import { rowsFor } from '../tasks/domain'
import { dayKey } from '../../lib/date'
import { useEffect, useState, useRef, useMemo, type CSSProperties } from 'react'
import { usePlanner } from '../../app/planner'
import { useAmbientSound } from './useAmbientSound'
import { nextFocusMode, taskFocusTotals } from './focus-tools'
import { focusReportStart } from './focus-report'
import { FlipClock, FocusDisplay } from './FocusDisplay'
import type { FocusRun } from '../../db/productivity'
import { activeFocus, cancelFocus, finishFocus, pauseFocus, remainingSeconds, resumeFocus, startFocus } from './domain'
const clock = (seconds:number) => `${Math.floor(seconds/60).toString().padStart(2,'0')}:${(seconds%60).toString().padStart(2,'0')}`
export function Focus() {
  const soundControls = useAmbientSound()
  const {state,write}=usePlanner()
  const [mode,setMode]=useState<FocusRun['mode']>('Focus'),[override,setOverride]=useState<number>(),[title,setTitle]=useState(''),[now,setNow]=useState(Date.now),[busy,setBusy]=useState(false)
  const [face,setFace]=useState<'Ring'|'Flip'>('Ring'),[immersive,setImmersive]=useState(false)
  const [taskId,setTaskId]=useState(''),[cycle,setCycle]=useState(false),[longEvery,setLongEvery]=useState(4)
  const [workspace,setWorkspace]=useState(false)
  const autoAttempt=useRef('')
  const [period,setPeriod]=useState<'All time'|'Today'|'This week'|'This month'>('All time')
  const presets = state.settings.pomodoroMinutes ?? defaultPhaseMinutes
  const minutes = override ?? presets[mode]
  const active = activeFocus(state.focusRuns)
  const activeId = active?.id, deadline = active?.deadline
  const stopwatchRunning = (state.settings.stopwatch?.startedAt ?? null) !== null
  const pulse = active?.status === 'Running' ? 250 : stopwatchRunning ? 1000 : 60000
  useEffect(() => {
    let timer: number | undefined
    let suspended = document.visibilityState !== 'visible'
    const tick = () => {
      const stamp = Date.now()
      if (suspended && activeId && deadline != null && stamp >= deadline) autoAttempt.current = activeId
      suspended = false
      setNow(stamp)
    }
    const visibility = () => {
      window.clearInterval(timer)
      if (document.visibilityState !== 'visible') { suspended = true; return }
      tick()
      timer = window.setInterval(tick, pulse)
    }
    visibility()
    document.addEventListener('visibilitychange', visibility)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', visibility)
    }
  }, [activeId, deadline, pulse])
  const left = active ? remainingSeconds(active,now) : Number.isFinite(minutes) ? Math.max(0, Math.min(240,minutes))*60 : 0
  const history=useMemo(()=>state.focusRuns.filter(r=>r.status==='Completed'||r.status==='Cancelled').toSorted((a,b)=>(b.ended??0)-(a.ended??0)),[state.focusRuns])
  const reportStart=focusReportStart(period,now,state.settings.weekStart)
  const report=history.filter(r=>r.ended!==null&&r.ended>=reportStart&&r.ended<=now)
  const completed=report.filter(r=>r.status==='Completed'&&r.mode==='Focus')
  const totals=taskFocusTotals(report)
  const task=state.tasks.find(t=>t.id===taskId)
  const todayStart=focusReportStart('Today',now,state.settings.weekStart)
  const localDay=dayKey(new Date(now))
  const workspaceTasks=useMemo(()=>workspace?rowsFor(state,localDay).filter(row=>!row.completed).map(row=>row.task):[],[workspace,state,localDay])
  const workspaceSessions=workspace?history.filter(r=>r.ended!==null&&r.ended>=todayStart&&r.ended<=now).toSorted((a,b)=>a.ended!-b.ended!||a.started-b.started||a.id.localeCompare(b.id)):[]
  const todayMinutes=Math.round(history.filter(r=>r.mode==='Focus'&&r.status==='Completed'&&r.ended!==null&&r.ended>=todayStart&&r.ended<=now).reduce((n,r)=>n+r.duration,0)/60)
  // Auto advance only for a fresh expiry in a visible, open timer page; no retroactive sessions.
  useEffect(()=>{
    if(!cycle||busy||!active||active.status!=='Running'||left!==0||active.deadline===null||document.visibilityState!=='visible'||now-active.deadline>5000||autoAttempt.current===active.id)return
    const id=active.id;autoAttempt.current=id
    void write(d=>{const r=activeFocus(d.focusRuns);if(!r||r.id!==id||r.deadline===null||Date.now()-r.deadline>5000||remainingSeconds(r,Date.now())!==0||document.visibilityState!=='visible')throw Error('Session needs manual completion.');finishFocus(r,Date.now());const next=nextFocusMode(d.focusRuns,longEvery);const linked=next==='Focus'?d.tasks.find(t=>t.id===taskId):undefined;d.focusRuns.push(startFocus(crypto.randomUUID(),next,linked?.title||next,(d.settings.pomodoroMinutes ?? defaultPhaseMinutes)[next]*60,Date.now(),linked?.id))})
  },[cycle,busy,active,left,now,write,longEvery,taskId])
  async function act(update:(r:FocusRun)=>void){if(!active||busy)return;setBusy(true);await write(d=>{const r=activeFocus(d.focusRuns);if(r?.id===active.id)update(r)});setNow(Date.now());setBusy(false)}
  const valid=Number.isInteger(minutes)&&minutes>=1&&minutes<=240
  async function start(){if(busy||!valid)return;setBusy(true);try{await write(d=>{if(activeFocus(d.focusRuns))throw Error('Finish the active session first.');const linked=mode==='Focus'?d.tasks.find(t=>t.id===taskId):undefined;d.focusRuns.push(startFocus(crypto.randomUUID(),mode,linked?.title||title.trim()||mode,minutes*60,Date.now(),linked?.id))});setNow(Date.now())}finally{setBusy(false)}}
  const action=!active?'Start session':left===0?'Record completed session':active.status==='Running'?'Pause':'Resume'
  const status=active?.status==='Running'&&left===0?'Time is up':active?.status??'Ready'
  function primary(){if(!active)void start();else if(left===0)void act(r=>finishFocus(r,Date.now()));else if(active.status==='Running')void act(r=>pauseFocus(r,Date.now()));else void act(r=>resumeFocus(r,Date.now()))}
  return <section className="productivity-module"><div className="page-title"><div><h1>Focus Timer</h1><p className="hint">Make space for one thing at a time.</p></div></div><div className="productivity-grid"><article className="surface panel focus-card"><div className="flow">{phaseModes.map(m=><button key={m} className={'button '+((active?.mode??mode)===m?'dark':'')} disabled={!!active||busy} onClick={()=>{setMode(m);setOverride(undefined)}}>{m}</button>)}</div><div className="flow" aria-label="Clock style">{(['Ring','Flip'] as const).map(f=><button key={f} type="button" className={'button '+(face===f?'dark':'')} aria-pressed={face===f} onClick={()=>setFace(f)}>{f} clock</button>)}<button type="button" className="button" disabled={!active&&!valid} onClick={()=>setImmersive(true)}>Full-screen flip clock</button><button type="button" className="button" onClick={()=>setWorkspace(true)}>Open focus workspace</button></div>{face==='Flip'?<FlipClock seconds={left}/>:<div className="focus-ring" style={{'--focus-progress':`${active?100*(active.duration-left)/active.duration:0}%`} as CSSProperties}><div><small>{active?.mode??mode}</small><strong aria-label="Time remaining">{clock(left)}</strong><small>{active?.status==='Running'&&left===0?'Time is up':active?.status??'Ready'}</small></div></div>}{active?<><h2>{active.title}</h2><div className="flow">{left===0?<button className="button dark" disabled={busy} onClick={()=>void act(r=>finishFocus(r,Date.now()))}>Record completed session</button>:active.status==='Running'?<button className="button dark" disabled={busy} onClick={()=>void act(r=>pauseFocus(r,Date.now()))}>Pause</button>:<button className="button dark" disabled={busy} onClick={()=>void act(r=>resumeFocus(r,Date.now()))}>Resume</button>}<button className="button" disabled={busy} onClick={()=>{if(confirm('End this session?'))void act(r=>cancelFocus(r,Date.now()))}}>End session</button></div></>:<form className="editor" onSubmit={e=>{e.preventDefault();void start()}}><label className="wide">Linked task (optional)<select disabled={mode!=='Focus'} value={task?.id??''} onChange={e=>setTaskId(e.target.value)}><option value="">No task</option>{state.tasks.map(t=><option key={t.id} value={t.id}>{t.title} · {t.date}</option>)}</select></label><label className="wide">Session name<input disabled={!!task&&mode==='Focus'} maxLength={160} placeholder="What are you focusing on?" value={title} onChange={e=>setTitle(e.target.value)}/></label><label className="wide">Minutes<input required type="number" min={1} max={240} step={1} value={Number.isFinite(minutes)?minutes:''} onChange={e=>setOverride(e.target.valueAsNumber)}/></label><button className="button dark wide" disabled={busy}>Start session</button></form>}<PomodoroPresets/>{!workspace && soundControls}<label className="flow"><input type="checkbox" checked={cycle} onChange={e=>{autoAttempt.current='';setCycle(e.target.checked)}}/> Auto-start next Pomodoro phase while this page is visible</label><label>Long break after <select value={longEvery} onChange={e=>setLongEvery(Number(e.target.value))}>{[2,3,4,5,6].map(n=><option key={n}>{n}</option>)}</select> focus sessions</label><p className="hint">The deadline persists on reload. Automatic cycles are opt-in, use your phase presets, and stop when this page is left or hidden at expiry. Record a missed completion manually. No background alarm.</p></article><article className="surface panel"><h2>Focus history</h2><p className="hint">Focus time today: {todayMinutes} min</p><label>Report period<select value={period} onChange={e=>setPeriod(e.target.value as typeof period)}>{(['All time','Today','This week','This month'] as const).map(p=><option key={p}>{p}</option>)}</select></label><div className="focus-stats"><div><small>Completed focus sessions</small><strong>{completed.length}</strong></div><div><small>Focus minutes</small><strong>{Math.round(completed.reduce((n,r)=>n+r.duration,0)/60)}</strong></div></div>{totals.length>0&&<div className="focus-task-totals"><h3>Focus by task</h3>{totals.map(t=><p key={t.id}>{t.title} · {Math.round(t.seconds/60)} min · {t.sessions} sessions</p>)}</div>}{!report.length&&<p className="hint">Your completed and ended sessions will appear here.</p>}{report.slice(0,50).map(r=><div className="productivity-row" key={r.id}><div><strong>{r.title}</strong><small>{r.mode} · {new Date(r.started).toLocaleString()}</small></div><div><strong>{Math.round((r.duration-r.remaining)/60)} min</strong><small>{r.status}</small></div></div>)}</article><Stopwatch now={now}/><DeadlineTimer/><FocusBreakdown runs={state.focusRuns} today={localDay} weekStart={state.settings.weekStart}/></div>{workspace&&<FocusWorkspace soundControls={soundControls} todayMinutes={todayMinutes} seconds={left} duration={active?.duration??left} title={active?.title||(mode==='Focus'?task?.title:undefined)||title||mode}
    status={status} action={action} busy={busy||(!active&&!valid)} linkedTaskId={active?active.taskId??'':task?.id??''}
    canLinkTask={!active&&mode==='Focus'&&!busy} tasks={workspaceTasks} sessions={workspaceSessions}
    onLinkTask={setTaskId} onAction={primary} onEnd={active?()=>{if(confirm('End this session?'))void act(r=>cancelFocus(r,Date.now()))}:undefined} onClose={()=>setWorkspace(false)}/>}
    {immersive&&<FocusDisplay seconds={left} title={active?.title||(mode==='Focus'?task?.title:undefined)||title||mode} status={status} action={action} busy={busy||(!active&&!valid)} onAction={primary} onClose={()=>setImmersive(false)}/>}</section>
}
