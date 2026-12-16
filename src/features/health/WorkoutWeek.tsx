import type { WorkoutSession } from '../../db/health'
import { dayKey, formatDate, offsetDay } from '../../lib/date'
import { workoutWeek } from './workout-week'

export function WorkoutWeek({ sessions, selected, first, onSelect, onLog }: {
  sessions: readonly WorkoutSession[]
  selected: Date
  first: number
  onSelect: (date: string) => void
  onLog?: (date: string) => void
}) {
  const rows = workoutWeek(sessions, selected, first)
  const active = rows.filter(row => row.sessions > 0).length
  const completed = rows.reduce((total, row) => total + row.complete, 0)
  const sets = rows.reduce((total, row) => total + row.setsDone, 0)
  return (
    <section className="surface panel health-card" aria-labelledby="workout-week-title">
      <div className="line">
        <h2 id="workout-week-title">Weekly activity</h2>
        <div className="actions">
          <button type="button" className="button" aria-label="Previous workout week" onClick={() => onSelect(dayKey(offsetDay(selected, -7)))}>Previous</button>
          <button type="button" className="button" aria-label="Next workout week" onClick={() => onSelect(dayKey(offsetDay(selected, 7)))}>Next</button>
        </div>
      </div>
      <p>{active} days with a session · {completed} completed sessions · {sets} sets logged</p>
      <div className="health-week workout-week" role="group" aria-label="Workout activity by day">
        {rows.map(row => {
          const status = !row.sessions ? 'No sessions' : [
            row.complete ? row.complete + ' complete' : '',
            row.partial ? row.partial + ' partial' : '',
            row.started ? row.started + ' started' : '',
          ].filter(Boolean).join(', ')
          return (
            <div key={row.date} className={row.complete ? 'reached' : ''}>
              <small><time dateTime={row.date}>{formatDate(row.day, { weekday: 'short', day: 'numeric' })}</time></small>
              <strong>{row.setsDone}/{row.setsTotal}</strong>
              <small>{status}</small>
              {onLog && row.date <= dayKey(new Date()) && <button type="button" className="button workout-day-log" aria-label={'Log workout on ' + row.date} onClick={() => onLog(row.date)}>+</button>}
            </div>
          )
        })}
      </div>
      <p className="hint">Counts recorded sessions only. An empty day is not a missed workout.</p>
    </section>
  )
}
