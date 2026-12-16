import { useEffect, useId, useState, type FormEvent } from 'react'
import { readSetRest, remainingSetRest, timerClock, validSetRest, type SetRest } from './deadline-timer'

const key = 'lifeos.timer.set-rest.v1'
function loadSetRest() { return readSetRest(localStorage.getItem(key)) }

export function SetRestTimer() {
  const id = useId()
  const [rest, setRest] = useState(() => { try { return loadSetRest() } catch { return null } })
  const [now, setNow] = useState(Date.now)
  const [error, setError] = useState('')
  const left = rest ? remainingSetRest(rest, now) : 0
  const resting = left > 0

  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key !== key && event.key !== null) return
      try { setRest(loadSetRest()); setNow(Date.now()) } catch { setError('Workout rest storage could not be read.') }
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [])

  useEffect(() => {
    if (!resting) return
    const update = () => setNow(Date.now())
    const tick = window.setInterval(update, 250)
    document.addEventListener('visibilitychange', update)
    window.addEventListener('pageshow', update)
    return () => {
      window.clearInterval(tick)
      document.removeEventListener('visibilitychange', update)
      window.removeEventListener('pageshow', update)
    }
  }, [resting])

  function mutate(change: (current: SetRest | null, now: number) => SetRest | null) {
    try {
      const current = loadSetRest()
      const now = Date.now()
      if (JSON.stringify(current) !== JSON.stringify(rest)) {
        setRest(current)
        setNow(now)
        setError('Workout rest changed in another tab. Review its current state and try again.')
        return
      }
      const target = change(current, now)
      if (target) localStorage.setItem(key, JSON.stringify({ version: 1, ...target }))
      else localStorage.removeItem(key)
      setRest(target)
      setNow(now)
      setError('')
    } catch { setError('Could not save workout rest on this device. Your workout log is unchanged.') }
  }

  function setup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const seconds = Number(form.get('seconds'))
    const sets = Number(form.get('sets'))
    if (!validSetRest(seconds, sets)) { setError('Enter valid rest seconds and sets.'); return }
    mutate(() => ({ seconds, sets, done: 0, deadline: null }))
  }

  const complete = !!rest && rest.done >= rest.sets
  return <article className="surface panel focus-stopwatch deadline-timer" aria-labelledby={id}>
    <h2 id={id}>Rest between sets</h2>
    <p className="hint">Times the break after you mark a set done here. Does not change your workout log.</p>
    {rest ? <>
      <strong role="timer" aria-label={`Workout rest time remaining ${timerClock(left)}`}>{timerClock(left)}</strong>
      <p role="status">{complete ? 'All sets done' : resting ? 'Resting' : rest.done > 0 ? 'Rest complete. Ready for the next set.' : 'Ready for the first set'}</p>
      <label>{rest.done} of {rest.sets} sets done<progress max={rest.sets} value={rest.done}/></label>
      <div className="flow">
        {!complete && <button type="button" className="button dark" disabled={resting} onClick={() => mutate((current, stamp) => {
          if (!current || current.done >= current.sets || remainingSetRest(current, stamp) > 0) return current
          const done = current.done + 1
          return { ...current, done, deadline: done < current.sets ? stamp + current.seconds * 1000 : null }
        })}>Set done</button>}
        {resting && <button type="button" className="button" onClick={() => mutate(current => current ? { ...current, deadline: null } : null)}>End rest early</button>}
        <button type="button" className="button" onClick={() => { if (complete || confirm('Reset this set counter?')) mutate(() => null) }}>Reset sets</button>
      </div>
    </> : <form className="editor" onSubmit={setup}>
      <label>Seconds between sets<input name="seconds" type="number" defaultValue={60} min={1} max={14400} step={1} required/></label>
      <label>Number of sets<input name="sets" type="number" defaultValue={3} min={1} max={100} step={1} required/></label>
      <button type="submit" className="button dark wide">Set up rest timer</button>
    </form>}
    {error && <p role="alert">{error}</p>}
  </article>
}
