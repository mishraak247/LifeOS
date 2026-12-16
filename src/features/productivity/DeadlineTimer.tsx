import { CompletionChime } from './CompletionChime'
import { useEffect, useId, useState, type FormEvent } from 'react'
import { readDeadlineTimer, timerClock, timerDeadline, timerElapsed, timerPosition, validTimerPlan, type TimerPlan, type DeadlineTimer as Timer } from './deadline-timer'

export function DeadlineTimer({ workout = false }: { workout?: boolean }) {
  const id = useId()
  const name = workout ? 'Workout interval timer' : 'Standalone countdown'
  const key = workout ? 'lifeos.timer.workout.v1' : 'lifeos.timer.countdown.v1'
  const [record, setRecord] = useState<Timer | null>(() => {
    try { return readDeadlineTimer(localStorage.getItem(key)) } catch { return null }
  })
  const [now, setNow] = useState(Date.now)
  const [error, setError] = useState('')
  const position = record && timerPosition(record, now)
  const completed = position?.phase === 'Complete'
  const running = !!record && record.startedAt !== null && !completed

  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key !== key && event.key !== null) return
      try {
        setRecord(readDeadlineTimer(localStorage.getItem(key)))
        setNow(Date.now())
      } catch { setError('Timer storage could not be read.') }
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [key])

  useEffect(() => {
    if (!running) return
    const update = () => setNow(Date.now())
    const tick = window.setInterval(update, 250)
    document.addEventListener('visibilitychange', update)
    window.addEventListener('pageshow', update)
    return () => {
      window.clearInterval(tick)
      document.removeEventListener('visibilitychange', update)
      window.removeEventListener('pageshow', update)
    }
  }, [running])

  function change(action: 'start' | 'pause' | 'resume' | 'reset', plan?: TimerPlan) {
    try {
      const stored = readDeadlineTimer(localStorage.getItem(key))
      const stamp = Date.now()
      if (JSON.stringify(stored) !== JSON.stringify(record)) {
        setRecord(stored)
        setNow(stamp)
        setError('This timer changed in another tab. Review its current state and try again.')
        return
      }
      let next: Timer | null
      if (action === 'reset') next = null
      else if (action === 'start' && plan && validTimerPlan(plan)) next = { plan, elapsedMs: 0, startedAt: stamp }
      else if (stored && timerPosition(stored, stamp).phase !== 'Complete') {
        next = { ...stored, elapsedMs: timerElapsed(stored, stamp), startedAt: action === 'pause' ? null : stamp }
      } else {
        setNow(stamp)
        return
      }
      if (next) localStorage.setItem(key, JSON.stringify({ version: 1, ...next }))
      else localStorage.removeItem(key)
      setRecord(next)
      setNow(stamp)
      setError('')
    } catch { setError('Could not save this timer on this device. No timer change was applied.') }
  }

  function start(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    const seconds = (field: string) => Number(fields.get(field))
    const plan = workout
      ? { work: seconds('work'), rest: seconds('rest'), rounds: seconds('rounds') }
      : { work: 60 * seconds('minutes') + seconds('seconds'), rest: 0, rounds: 1 }
    if (!validTimerPlan(plan)) {
      setError(workout ? 'Enter valid interval lengths and rounds.' : 'Enter a duration from 1 second to 4 hours.')
      return
    }
    change('start', plan)
  }

  return <article className="surface panel focus-stopwatch deadline-timer" aria-labelledby={id}>
    <h2 id={id}>{name}</h2>
    <strong role="timer" aria-label={`${name}: ${timerClock(position?.left ?? 0)} left`}>{timerClock(position?.left ?? 0)}</strong>
    {workout && position && record && <label>Workout interval progress<progress max={record.plan.rounds} value={completed ? record.plan.rounds : position.round - 1 + (position.phase === 'Rest' ? 1 : 0)}/></label>}
    <span role="status">{!position ? 'Ready' : completed ? 'Time is up' :
      `${running ? 'Running' : 'Paused'}${workout ? ` · ${position.phase}, round ${position.round} of ${record!.plan.rounds}` : ''}`}</span>
    {!record ? <form className="editor" onSubmit={start}>
      {workout ? <>
        <label>Work seconds<input name="work" type="number" defaultValue={30} min={1} max={14400} step={1} required/></label>
        <label>Rest seconds<input name="rest" type="number" defaultValue={60} min={0} max={14400} step={1} required/></label>
        <label>Rounds<input name="rounds" type="number" defaultValue={3} min={1} max={20} step={1} required/></label>
      </> : <>
        <label>Duration (min)<input name="minutes" type="number" defaultValue={5} min={0} max={240} step={1} required/></label>
        <label>Duration (sec)<input name="seconds" type="number" defaultValue={0} min={0} max={59} step={1} required/></label>
      </>}
      <button type="submit" className="button dark wide">{workout ? 'Start workout timer' : 'Start countdown'}</button>
    </form> : <div className="flow">
      {!completed && <button type="button" className="button dark" onClick={() => change(running ? 'pause' : 'resume')}>{running ? 'Pause timer' : 'Resume timer'}</button>}
      <button type="button" className="button" onClick={() => { if (completed || confirm('Reset this timer?')) change('reset') }}>Reset timer</button>
    </div>}
    {workout && <p className="hint">Work and rest run automatically for the rounds you set.</p>}
    <CompletionChime deadline={record ? timerDeadline(record) : null} now={now}/>
    <p className="hint">Continues by the device clock when you leave. No background alarm. Stored on this browser, separately from planner backups and focus history.</p>
    {error && <p role="alert">{error}</p>}
  </article>
}
