import { ArrowLeft, ArrowRight, CalendarRange, ChevronRight } from 'lucide-react'
import { Link } from 'react-router'
import { usePlanner } from '../../app/planner'
import { prettyDate } from '../tasks/domain'
import { dayKey, formatDate, offsetDay, relativeHome, sevenDays, supportedDate } from '../../lib/date'
import { countItems, type PlanForDay } from '../home/day'

interface Props {
  selected: Date
  today: Date
  planFor: PlanForDay
  search: string
}

function nextWeek(selected: Date) {
  return sevenDays(offsetDay(selected, 1)).filter(supportedDate)
}

export function UpcomingSummary({ selected, planFor, search }: Props) {
  const days = nextWeek(selected)
  const count = days.reduce((sum, day) => sum + countItems(planFor(day)), 0)
  const first = days.find((day) => countItems(planFor(day)))
  const plan = first && planFor(first)
  const deadline = plan && [...plan.events, ...plan.tasks, ...plan.care][0]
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
            {formatDate(first, { weekday: 'short' })} · {deadline.title}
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
        {days.map((day) => {
          const plan = planFor(day)
          const items = [
            ...state.lists.filter((l) => !l.archived && l.date === dayKey(day)),
            ...plan.events,
            ...plan.tasks,
            ...plan.care,
          ]
          return (
            <li key={dayKey(day)}>
              <Link to={relativeHome(day, today)}>
                <time dateTime={dayKey(day)}>
                  {formatDate(day, {
                    weekday: 'short',
                    month: 'short',
                    day: 'numeric',
                  })}
                </time>
                <span>{items.length ? items.map((item) => item.title).join(' · ') : 'Nothing planned'}</span>
                <ChevronRight aria-hidden="true" />
              </Link>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
