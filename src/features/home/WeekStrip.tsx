import { usePlanner } from '../../app/planner'
import { Plus } from 'lucide-react'
import { useState } from 'react'
import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react'
import { useNavigate } from 'react-router'
import { Dialog } from '../../components/Dialog'
import {
  dayKey,
  formatDate,
  longDate,
  offsetDay,
  parseDay,
  relativeHome,
  supportedDate,
  weekOf,
} from '../../lib/date'
import { countItems, progressFor, type PlanForDay } from './day'

interface Props {
  selected: Date
  today: Date
  planFor: PlanForDay
}

export function WeekStrip({ selected, today, planFor }: Props) {
  const { state, edit, sample } = usePlanner()
  const [picking, setPicking] = useState(false)
  const navigate = useNavigate()
  const select = (day: Date) => {
    setPicking(false)
    void navigate(relativeHome(day, today))
  }
  const previous = offsetDay(selected, -7)
  const next = offsetDay(selected, 7)
  const days = weekOf(selected, { Sunday: 0, Monday: 1, Saturday: 6 }[state.settings.weekStart])
  const range = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', calendar: 'gregory' }).formatRange(days[0]!, days[6]!)
  return (
    <section className="week-strip" aria-label="Choose a day">
      <div className="week-tools">
        <h2>
          <button className="month" aria-haspopup="dialog" onClick={() => setPicking(true)}>
            <span>{formatDate(selected, { month: 'long', year: 'numeric' })}<small className="week-range" aria-hidden>{range}</small></span>
            <ChevronDown aria-hidden="true" />
          </button>
        </h2>
        <div className="week-actions">
          {!sample && (
            <button
              className="button dark add"
              aria-label="Add task"
              title="Add task (Alt+N)"
              onClick={() => edit({ date: dayKey(selected) })}
            >
              <Plus aria-hidden />
              <span>Add task</span>
            </button>
          )}
          <button className="button today" onClick={() => select(today)}>
            Today
          </button>
          <button
            className="icon-button"
            aria-label="Previous week"
            disabled={!supportedDate(previous)}
            onClick={() => select(previous)}
          >
            <ChevronLeft aria-hidden="true" />
          </button>
          <button
            className="icon-button"
            aria-label="Next week"
            disabled={!supportedDate(next)}
            onClick={() => select(next)}
          >
            <ChevronRight aria-hidden="true" />
          </button>
        </div>
      </div>
      <div className="days">
        {days.map((day) => {
          const key = dayKey(day)
          const current = key === dayKey(today)
          const plan = planFor(day)
          const count = countItems(plan)
          const { percent, done, total } = progressFor(plan)
          return (
            <button
              key={key}
              className="day"
              aria-pressed={key === dayKey(selected)}
              aria-description={
                longDate(day) + (count ? ', ' + count + (count === 1 ? ' item' : ' items') : '') + (total ? ', ' + done + ' of ' + total + ' complete' : '')
              }
              aria-current={current ? 'date' : undefined}
              disabled={!supportedDate(day)}
              onClick={() => select(day)}
            >
              <span className="weekday">{formatDate(day, { weekday: 'short' })}</span>
              <span className="day-number">
                {percent !== null && <svg className="day-ring" viewBox="0 0 32 32" aria-hidden="true">
                  <circle cx="16" cy="16" r="14" />
                  {percent > 0 && <circle className="day-ring-value" cx="16" cy="16" r="14" pathLength="100" strokeDasharray={percent + ' 100'} transform="rotate(-90 16 16)" />}
                </svg>}
                {formatDate(day, { day: 'numeric' })}
              </span>
              {count > 0 && <span className="item-dot" />}
            </button>
          )
        })}
      </div>
      {picking && (
        <Dialog title="Go to date" onDismiss={() => setPicking(false)}>
          <form
            className="jump-form"
            onSubmit={(event) => {
              event.preventDefault()
              const day = parseDay(String(new FormData(event.currentTarget).get('date')))
              if (day) select(day)
            }}
          >
            <label htmlFor="jump-date">Choose a date</label>
            <input
              id="jump-date"
              type="date"
              name="date"
              required
              min="0001-01-01"
              max="9999-12-31"
              defaultValue={dayKey(selected)}
            />
            <button type="submit" className="button dark">
              Go to date
            </button>
          </form>
        </Dialog>
      )}
    </section>
  )
}
