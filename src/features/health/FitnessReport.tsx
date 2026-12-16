import { useRef, useState } from 'react'
import { Dialog } from '../../components/Dialog'
import { usePlanner } from '../../app/planner'
import { dayKey, formatDate } from '../../lib/date'
import type { WorkoutSession } from '../../db/health'
import { activityPresets, fitnessReport, quickWorkout } from './fitness-report'

const goalKey = 'lifeos.fitness.weekly-goal.v1'
const defaultGoal = 3

function readGoal() {
  try {
    const value = Number(window.localStorage.getItem(goalKey))
    if (Number.isInteger(value) && value >= 1 && value <= 100) return value
  } catch { /* Device storage may be unavailable. */ }
  return defaultGoal
}

const number = (n: number) => new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 }).format(n)

export function FitnessReport({ sessions, selected, first }: { sessions: readonly WorkoutSession[]; selected: Date; first: number }) {
  const [goal, setGoal] = useState(readGoal), [goalMessage, setGoalMessage] = useState('')
  const report = fitnessReport(sessions, selected, first, goal)
  const peak = Math.max(...report.weekdays.map(day => day.count))
  return (
    <section className="surface panel health-card fitness-report" aria-labelledby="fitness-report-title">
      <div className="line">
        <h2 id="fitness-report-title">Fitness summary</h2>
        <form className="fitness-goal-form" onSubmit={event => {
          event.preventDefault()
          const value = Number(new FormData(event.currentTarget).get('goal'))
          if (!Number.isInteger(value) || value < 1 || value > 100) return setGoalMessage('Enter a weekly goal from 1 to 100.')
          try {
            window.localStorage.setItem(goalKey, String(value))
            setGoalMessage('Weekly goal saved on this device.')
          } catch {
            setGoalMessage('Weekly goal changed for this visit; device storage was unavailable.')
          }
          setGoal(value)
        }}>
          <label htmlFor="fitness-weekly-goal">Weekly workout goal</label>
          <input id="fitness-weekly-goal" name="goal" required type="number" min="1" max="100" step="1" defaultValue={goal} />
          <button className="button">Save goal</button>
        </form>
      </div>
      <p className="hint" role="status">{goalMessage}</p>
      <div className="fitness-metrics">
        <p><strong>{report.workouts}/{goal}</strong><span>Completed this week</span></p>
        <p><strong>{report.remaining}</strong><span>Remaining to goal</span></p>
        <p><strong>{report.activeDays}</strong><span>Active days</span></p>
        <p><strong>{number(report.totalMinutes)}</strong><span>Recorded minutes</span></p>
        <p><strong>{report.averageMinutes === null ? '—' : number(report.averageMinutes)}</strong><span>Average timed minutes</span></p>
      </div>
      <progress value={Math.min(report.workouts, goal)} max={goal} aria-label="Weekly workout goal progress" />
      <p className="hint">Counts completed sessions in the selected week. Duration uses recorded set minutes, not estimated time. The weekly goal is an unbacked device preference.</p>
      <details className="fitness-rhythm">
        <summary>Activity rhythm · eight weeks</summary>
        <p>{report.goalWeeks} of 8 weeks met the current goal · best week {report.bestWeek} · average {number(report.averageWeekly)} sessions/week</p>
        <ol className="health-week" aria-label="Eight weekly workout counts">
          {report.weeks.map(week => <li key={week.start}><time dateTime={week.start}>{formatDate(week.day, { month: 'short', day: 'numeric' })}</time><strong>{week.count}</strong></li>)}
        </ol>
        {peak > 0 ? <>
          <p>Most active weekdays: {report.weekdays.filter(day => day.count === peak).map(day => formatDate(day.day, { weekday: 'long' })).join(', ')}</p>
          <p>Most frequent activity: {report.mix[0]?.label}</p>
          <ul className="fitness-mix" aria-label="Activity type distribution">{report.mix.slice(0, 12).map(row => <li key={row.label}>{row.label} · {row.count}</li>)}</ul>
          {report.mix.length > 12 && <p className="hint">Showing the 12 most common workout titles.</p>}
        </> : <p className="hint">Complete a session to see your activity mix.</p>}
      </details>
    </section>
  )
}

export function QuickWorkoutDialog({ date, close }: { date: string; close: (savedDate?: string) => void }) {
  const { write, error } = usePlanner()
  const [kind, setKind] = useState<string>(activityPresets[0]), [saving, setSaving] = useState(false), [validation, setValidation] = useState('')
  const pending = useRef(false)
  return (
    <Dialog title="Log completed workout" onDismiss={() => { if (!pending.current) close() }}>
      <form className="editor" onSubmit={async event => {
        event.preventDefault()
        if (pending.current) return
        const fields = new FormData(event.currentTarget)
        const chosenDate = String(fields.get('date') ?? '')
        try {
          const session = quickWorkout(kind === 'Custom activity' ? String(fields.get('custom') ?? '') : kind, chosenDate, Number(fields.get('minutes')), String(fields.get('notes') ?? ''))
          if (chosenDate > dayKey(new Date())) throw Error('A completed workout cannot be logged in the future.')
          setValidation('')
          pending.current = true
          setSaving(true)
          if (await write(draft => { draft.workoutSessions.push(session) })) close(chosenDate)
        } catch (reason) {
          setValidation(reason instanceof Error && !reason.message.startsWith('[') ? reason.message : 'Enter an activity name, valid date and duration.')
        } finally {
          pending.current = false
          setSaving(false)
        }
      }}>
        <label>Activity type<select value={kind} onChange={event => setKind(event.target.value)}>{[...activityPresets, 'Custom activity'].map(option => <option key={option}>{option}</option>)}</select></label>
        {kind === 'Custom activity' && <label>Activity name<input name="custom" required maxLength={160} /></label>}
        <label>Date<input name="date" required type="date" max={dayKey(new Date())} defaultValue={date} /></label>
        <label>Duration (minutes)<input name="minutes" required type="number" min="0.1" max="1440" step="any" /></label>
        <label className="wide">Notes (optional)<textarea name="notes" maxLength={5000} /></label>
        <p className="hint wide">Saves one completed session without creating a workout plan.</p>
        <button className="button dark wide" disabled={saving}>{saving ? 'Saving…' : 'Save workout log'}</button>
        {(validation || error) && <p className="wide" role="alert">{validation || error}</p>}
      </form>
    </Dialog>
  )
}
