import { useRef, useState } from 'react'
import { usePlanner } from '../../app/planner'
import { blankStopwatch, defaultPhaseMinutes, phaseModes, stopwatchClock, stopwatchElapsed, type PhaseMinutes } from './focus-clock'

export function PomodoroPresets() {
  const { state, write } = usePlanner()
  const minutes = state.settings.pomodoroMinutes ?? defaultPhaseMinutes
  const [busy, setBusy] = useState(false)
  const [formReset, resetForm] = useState(0)
  const [message, setMessage] = useState('')
  const pending = useRef(false)

  return <details className="focus-presets">
    <summary>Pomodoro phase presets</summary>
    <p className="hint">Changes future sessions, including automatic phases. Does not change a running timer.</p>
    <div className="flow" role="group" aria-label="Quick work and rest presets">
      {([[25,5],[50,10],[10,5],[90,20]] as const).map(([work,rest])=><button key={work} type="button" className={'button'+(minutes.Focus===work&&minutes['Short break']===rest?' dark':'')} aria-pressed={minutes.Focus===work&&minutes['Short break']===rest} disabled={busy} onClick={async()=>{
        if(pending.current)return
        pending.current=true;setBusy(true);setMessage('Saving phase presets…')
        try {
          const ok=await write(draft=>{draft.settings.pomodoroMinutes={...(draft.settings.pomodoroMinutes??defaultPhaseMinutes),Focus:work,'Short break':rest}})
          setMessage(ok?'Phase presets saved.':'Phase presets could not be saved.')
        } finally {pending.current=false;setBusy(false)}
      }}>{work} / {rest}</button>)}
    </div>
    <form key={phaseModes.map(mode => minutes[mode]).join('-') + ':' + formReset}
      className="editor" onSubmit={async event => {
        event.preventDefault()
        if (pending.current) return
        const inputs = new FormData(event.currentTarget)
        const values: PhaseMinutes = {
          Focus: Number(inputs.get('Focus')),
          'Short break': Number(inputs.get('Short break')),
          'Long break': Number(inputs.get('Long break')),
        }
        pending.current = true
        setBusy(true)
        setMessage('Saving phase presets…')
        try {
          const ok = await write(draft => { draft.settings.pomodoroMinutes = values })
          setMessage(ok ? 'Phase presets saved.' : 'Phase presets could not be saved.')
        }
        finally { pending.current = false; setBusy(false) }
      }}>
      {phaseModes.map(mode => <label key={mode}>{mode} preset (minutes)
        <input name={mode} type="number" required min={1} max={240} step={1} defaultValue={minutes[mode]} />
      </label>)}
      <button type="submit" className="button dark" disabled={busy}>Save phase presets</button>
      <button type="button" className="button" disabled={busy} onClick={async () => {
        if (pending.current) return
        pending.current = true
        setBusy(true)
        try {
          if (await write(draft => { delete draft.settings.pomodoroMinutes })) {
            resetForm(current => current + 1)
            setMessage('Default phase presets restored.')
          }
        }
        finally { pending.current = false; setBusy(false) }
      }}>Reset phase presets</button>
    </form>
    <p className="hint" role="status">{message}</p>
  </details>
}

export function Stopwatch({ now }: { now: number }) {
  const { state, write } = usePlanner()
  const [busy, setBusy] = useState(false)
  const pending = useRef(false)
  const stopwatch = state.settings.stopwatch ?? blankStopwatch
  const elapsed = stopwatchElapsed(stopwatch, now)
  const running = stopwatch.startedAt !== null
  const action = running ? 'Pause stopwatch' : stopwatch.elapsedMs > 0 ? 'Resume stopwatch' : 'Start stopwatch'

  async function change(type: 'start' | 'pause' | 'reset') {
    if (pending.current || (type === 'reset' && !confirm('Reset elapsed time to zero?'))) return
    pending.current = true
    setBusy(true)
    try {
      await write(draft => {
        const current = draft.settings.stopwatch ?? blankStopwatch
        if (type === 'reset') delete draft.settings.stopwatch
        else if (type === 'start' && current.startedAt === null)
          draft.settings.stopwatch = { elapsedMs: current.elapsedMs, startedAt: Date.now() }
        else if (type === 'pause' && current.startedAt !== null)
          draft.settings.stopwatch = { elapsedMs: stopwatchElapsed(current, Date.now()), startedAt: null }
      })
    } finally { pending.current = false; setBusy(false) }
  }

  return <article className="surface panel focus-stopwatch" aria-labelledby="stopwatch-title">
    <h2 id="stopwatch-title">Stopwatch</h2>
    <strong role="timer" aria-label={'Stopwatch elapsed time ' + stopwatchClock(elapsed)}>{stopwatchClock(elapsed)}</strong>
    <span role="status">{running ? 'Running' : stopwatch.elapsedMs > 0 ? 'Paused' : 'Ready'}</span>
    <div className="flow">
      <button type="button" className="button dark" disabled={busy} onClick={() => void change(running ? 'pause' : 'start')}>{action}</button>
      <button type="button" className="button" disabled={busy || (!running && elapsed === 0)} onClick={() => void change('reset')}>Reset stopwatch</button>
    </div>
    <p className="hint">A running stopwatch continues when you leave. It doesn’t add to Pomodoro history.</p>
  </article>
}
