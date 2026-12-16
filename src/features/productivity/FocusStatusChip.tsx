import { useEffect, useState } from 'react'
import { Timer } from 'lucide-react'
import { Link } from 'react-router'
import type { FocusRun } from '../../db/productivity'
import { remainingSeconds } from './domain'

/** Display the existing deadline; never start, finish or duplicate a session. */
export function FocusStatusChip({run,date}:{run:FocusRun;date:string}) {
  const [now,setNow]=useState(Date.now)
  useEffect(()=>{
    if(run.status!=='Running')return
    const tick=()=>setNow(Date.now())
    const interval=window.setInterval(tick,250)
    document.addEventListener('visibilitychange',tick)
    return()=>{window.clearInterval(interval);document.removeEventListener('visibilitychange',tick)}
  },[run.status])
  const left=remainingSeconds(run,now)
  const clock=String(Math.floor(left/60)).padStart(2,'0')+':'+String(left%60).padStart(2,'0')
  const phase=run.status==='Paused'?'Paused':left===0?'Time is up':run.mode
  return <Link className="focus-status-chip" to={'/timer?date='+encodeURIComponent(date)}
    aria-label={'Open active Focus timer: '+phase+', '+clock}>
    <Timer aria-hidden="true"/>
    <span className="focus-chip-phase">{phase}</span>
    <strong>{clock}</strong>
  </Link>
}
