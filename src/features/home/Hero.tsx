import { scheduled } from '../../db/schema'
import { MoonStar } from 'lucide-react'
import { dayKey } from '../../lib/date'
import { greeting, progressFor, type DayPlan } from './day'
import sun from '../../art/sun.svg'
import { Landscape } from '../../art/Landscape'
import { usePlanner } from '../../app/planner'
import { prettyDate } from '../tasks/domain'

interface Props {
  selected: Date
  today: Date
  plan: DayPlan
}

export function Hero({ selected, today, plan }: Props) {
  const { done, total, percent } = progressFor(plan)
  const { state } = usePlanner()
  const { settings } = state
  const routines = state.habits.filter((h) => scheduled(h, dayKey(selected)))
  const ratio = (kind: string) => {
    const list = routines.filter((h) => h.kind === kind)
    return [
      list.filter((h) =>
        state.checks.some((c) => c.habitId === h.id && c.date === dayKey(selected) && c.done),
      ).length,
      list.length,
    ] as const
  }
  const [a, b] = ratio('Habit'),
    [c, d] = ratio('Tracker')
  const hour = today.getHours()
  return (
    <section className="hero surface" aria-labelledby="greeting">
      <Landscape percent={percent} />
      <div className="salutation">
        <h1 id="greeting">
          {greeting(hour)}
          {settings.name && ', ' + settings.name}
          {hour < 18 ? (
            <img src={sun} width="37" height="37" alt="" />
          ) : (
            <MoonStar className="moon" aria-hidden="true" />
          )}
        </h1>
        <time dateTime={dayKey(selected)} aria-live="polite">
          {prettyDate(selected, settings)}
        </time>
      </div>
      <div className="progress" role="status">
        <div className="progress-dial">
          <svg viewBox="0 0 72 72" aria-hidden="true" fill="none" strokeWidth="6">
            <circle className="track" cx="36" cy="36" r="32" />
            {percent !== null && (
              <circle
                className="value"
                cx="36"
                cy="36"
                r="32"
                pathLength="100"
                strokeDasharray={percent + ' 100'}
                transform="rotate(-90 36 36)"
              />
            )}
          </svg>
          {percent === null ? <span aria-hidden="true">—</span> : percent + '%'}
        </div>
        <div>
          <h2>Daily progress</h2>
          <p>{total ? done + ' of ' + total + ' complete' : 'No items yet'}</p>
          {!!total && (
            <div className="ratios">
              <span>
                Schedule {plan.tasks.filter((t) => t.completed).length}/{plan.tasks.length}
              </span>
              <span>
                Self-care {plan.care.filter((t) => t.completed).length - a - c}/{plan.care.length - b - d}
              </span>
              <span>
                Trackers {c}/{d}
              </span>
              <span>
                Habits {a}/{b}
              </span>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
