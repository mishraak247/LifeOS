import { ArrowLeft, ArrowRight, CalendarRange, ChevronRight } from 'lucide-react'
import { Link } from 'react-router'
import { usePlanner } from '../../app/planner'
import { prettyDate } from '../tasks/domain'
import { dayKey, formatDate, offsetDay, relativeHome, sevenDays, supportedDate } from '../../lib/date'
import type { PlanForDay } from '../home/day'
import type { Planner } from '../../db/schema'
import { remindersForDay, reminderClock } from '../productivity/domain'
import { prettyTime } from '../tasks/domain'

interface Props {
  selected: Date
  today: Date
  planFor: PlanForDay
  search: string
}

function nextWeek(selected: Date) {
  return sevenDays(offsetDay(selected, 1)).filter(supportedDate)
}

function agendaDay(state: Planner, planFor: PlanForDay, day: Date) {
  const date = dayKey(day), plan = planFor(day)
  const items = [
    ...state.lists.filter(l => !l.archived && l.date === date),
    ...plan.events, ...plan.tasks, ...plan.care,
  ]
  const reminders = remindersForDay(state.reminders, date)
  return { day, date, items, reminders, count: items.length + reminders.length }
}

export function UpcomingSummary({ selected, planFor, search }: Props) {
  const { state } = usePlanner()
  const days = nextWeek(selected).map(day => agendaDay(state, planFor, day))
  const count = days.reduce((sum, day) => sum + day.count, 0)
  const first = days.find(day => day.count)
  const deadline = first && (first.items[0] ?? first.reminders[0])
  return (
    <Link className="surface upcoming" to={'/upcoming' + search}>
      <span className="icon-box">
        <CalendarRange aria-hidden="true" />
      </span>
      <h2>Upcoming</h2>
      <p>
        {count ? count + (count === 1 ? ' item' : ' items') : 'Nothing planned'} in the next 7 days
        {first && deadline && (
          <small>
            {formatDate(first.day, { weekday: 'short' })} · {deadline.title}
          </small>
        )}
      </p>
      <span className="view-all">
        View all <ArrowRight aria-hidden="true" />
      </span>
    </Link>
  )
}

export function Upcoming({ selected, planFor, search, today }: Props) {
  const { state } = usePlanner()
  const days = nextWeek(selected)
  return (
    <section className="agenda">
      <Link className="back" to={'/' + search}>
        <ArrowLeft aria-hidden="true" /> Back to home
      </Link>
      <h1>Upcoming</h1>
      <p>Next 7 days after {prettyDate(selected, state.settings)}</p>
      <ul className="surface agenda-list">
        {days.length === 0 && <li>End of the supported calendar.</li>}
        {days.map(day => {
          const { date, items, reminders } = agendaDay(state, planFor, day)
          const reminderCount = reminders.length ? reminders.length + (reminders.length === 1 ? ' reminder' : ' reminders') : ''
          return (
            <li key={date} data-date={date}>
              <Link to={relativeHome(day, today)}>
                <time dateTime={dayKey(day)}>
                  {formatDate(day, {
                    weekday: 'short',
                    month: 'short',
                    day: 'numeric',
                  })}
                </time>
                <span>{[...items.map(item => item.title), reminderCount].filter(Boolean).join(' · ') || 'Nothing planned'}</span>
                <ChevronRight aria-hidden="true" />
              </Link>
              {reminders.map(r => (
                <Link className="agenda-reminder" key={r.id} to={'/reminders?date='+date+'&reminder='+r.id}>
                  <span>{prettyTime(reminderClock(r), state.settings)} · Reminder · {r.title}</span>
                  <ChevronRight aria-hidden="true" />
                </Link>
              ))}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
