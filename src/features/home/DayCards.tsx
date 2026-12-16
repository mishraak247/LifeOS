import { calendarDay } from '../modules'
import { scheduled, type DashboardWidget } from '../../db/schema'
import { HabitRow } from '../HabitRow'
import { Link } from 'react-router'
import { Star } from 'lucide-react'
import { usePlanner } from '../../app/planner'
import { dayKey } from '../../lib/date'
import { prettyTime, rowsFor, taskRows } from '../tasks/domain'
import { TaskList } from '../tasks/TaskList'
import { useId, useState, type ReactNode } from 'react'
import { CalendarDays, Check, ChevronDown, CircleCheckBig, Heart, type LucideIcon } from 'lucide-react'
import { formatDate } from '../../lib/date'
import { progressBreakdown, type CheckItem, type DayPlan } from './day'
import calendar from '../../art/calendar.svg'
import list from '../../art/list.svg'
import plant from '../../art/plant.svg'

const sections = {
  priorities: { title: 'Daily priorities', icon: Star, art: list, message: 'No high priorities' },
  schedule: { title: 'Schedule', icon: CalendarDays, art: calendar, message: 'No events scheduled' },
  tasks: { title: 'Tasks', icon: CircleCheckBig, art: list, message: 'No tasks for this day' },
  care: { title: 'Care', icon: Heart, art: plant, message: 'No routines planned' },
} satisfies Record<string, { title: string; icon: LucideIcon; art: string; message: string }>

interface CardProps {
  name: keyof typeof sections
  count: number
  quick?: string
  children: ReactNode
}

function DayCard({ name, count, children, quick }: CardProps) {
  const { title, icon: Icon, art, message } = sections[name]
  const id = useId()
  const { state, sample, write } = usePlanner()
  const [preview, setPreview] = useState(true)
  const open = sample ? preview : !state.settings.collapsed.includes(name)
  if (state.settings.hidden.includes(name)) return null
  function toggle() {
    if (sample) setPreview(!open)
    else
      void write((d) => {
        d.settings.collapsed = open
          ? [...d.settings.collapsed, name]
          : d.settings.collapsed.filter((n) => n !== name)
      })
  }
  return (
    <section className={'surface day-card ' + name} aria-label={title}>
      <h2>
        <button aria-expanded={open} aria-controls={id} onClick={toggle}>
          <span className="icon-box">
            <Icon aria-hidden="true" />
          </span>
          {title}
          <span className="count">{count}</span>
          <ChevronDown className="fold" aria-hidden="true" />
        </button>
      </h2>
      <div id={id} hidden={!open}>
        {count ? (
          children
        ) : (
          <div className="empty">
            <img src={art} width="124" height="98" alt="" />
            <p>{message}</p>
          </div>
        )}
        {quick && (
          <Link className="quick" to={quick}>
            + {name === 'tasks' ? 'New task' : name === 'care' ? 'New routine' : 'New event'}
          </Link>
        )}
      </div>
    </section>
  )
}

function Checklist({ items }: { items: readonly CheckItem[] }) {
  return (
    <ul className="plan-list">
      {items.map((item) => (
        <li key={item.title} className={item.completed ? 'done' : ''}>
          <span className="check">{item.completed && <Check aria-hidden="true" />}</span>
          <span className="sr-only">{item.completed ? 'Complete' : 'Incomplete'}</span>
          <span>{item.title}</span>
        </li>
      ))}
    </ul>
  )
}

export function DayCards({ plan, selected, today, upcoming }: { plan: DayPlan; selected: Date; today: Date; upcoming?: ReactNode }) {
  const { state, sample, edit } = usePlanner()
  const rows = rowsFor(state, dayKey(selected))
  const care = rows.filter((r) => r.task.category.toLowerCase() === 'care')
  const tasks = rows.filter((r) => !care.includes(r))
  const schedule = rows.filter((r) => r.task.time).sort((a, b) => a.task.time.localeCompare(b.task.time))
  const date = dayKey(selected)
  const habits = state.habits.filter((h) => scheduled(h, date))
  const events = calendarDay(state, date)
  const deadlines = state.projects.filter((p) => p.deadline === date && p.status !== 'Archived')
  const reminders = habits.filter(
    (h) => h.time && !state.checks.some((c) => c.date === date && c.habitId === h.id && c.done),
  )
  const priorities = rows.filter((r) => r.task.priority === 'High')
  const missed = taskRows(state, 'Overdue', today)
  const overdue = !!missed.length && (
    <Link className="missed" to="/tasks?view=Overdue">
      {missed.length} overdue {missed.length === 1 ? 'task' : 'tasks'} · Review
    </Link>
  )
  const priorityCard = !!priorities.length && (
    <DayCard name="priorities" count={priorities.length}>
      <div className="priority-items">
        {priorities.map((r) => (
          <button
            key={r.task.id}
            onClick={() => edit({ date: r.date, row: r })}
            className={r.completed ? 'strike' : ''}
          >
            {r.completed && <Check aria-hidden />}
            {r.task.title}
          </button>
        ))}
      </div>
    </DayCard>
  )
  const scheduleCard = (
    <DayCard
      name="schedule"
      quick={'/calendar?new=1&date=' + date}
      count={schedule.length + events.length + deadlines.length}
    >
      <ul className="timeline">
        {deadlines.map((p) => (
          <li key={p.id}>
            <Link to={'/work?date=' + date}>Due · {p.title}</Link>
          </li>
        ))}
        {[...events, ...schedule]
          .sort((a, b) =>
            ('task' in a ? a.task.time : a.time).localeCompare('task' in b ? b.task.time : b.time),
          )
          .map((r) =>
            'task' in r ? (
              <li key={r.task.id}>
                <button onClick={() => edit({ date: r.date, row: r })}>
                  <time dateTime={r.task.time}>{prettyTime(r.task.time, state.settings)}</time>
                  <span className={r.completed ? 'strike' : ''}>{r.task.title}</span>
                </button>
              </li>
            ) : (
              <li key={r.event.id}>
                <Link to={'/calendar?date=' + date}>
                  <time>
                    {prettyTime(r.time, state.settings) || (r.event.time ? 'Continues' : 'All day')}
                  </time>{' '}
                  {r.event.title}
                </Link>
              </li>
            ),
          )}
      </ul>
    </DayCard>
  )
  const taskCard = (
    <DayCard name="tasks" quick={'/tasks?new=1&date=' + date} count={tasks.length}>
      <TaskList rows={tasks} />
    </DayCard>
  )
  const careCard = (
    <DayCard name="care" quick={'/care?new=1&date=' + date} count={care.length + habits.length}>
      <TaskList rows={care} />
      {habits.map((h) => (
        <HabitRow key={h.id} h={h} date={date} />
      ))}
    </DayCard>
  )
  const reminderPanel = !!reminders.length && (
    <section className="surface panel reminders">
      <h2>Reminders</h2>
      {reminders.map((h) => (
        <p key={h.id}>
          {prettyTime(h.time, state.settings)} · {h.title}
        </p>
      ))}
    </section>
  )
  if (!sample) {
    const order = state.settings.widgetOrder
    const cards: Record<DashboardWidget, ReactNode> = {
      priorities: priorityCard, schedule: scheduleCard, tasks: taskCard, care: careCard, upcoming,
    }
    const summaries = progressBreakdown(plan).filter(row => row.category === 'Work' || row.category === 'Self-care')
    return <>
      {overdue}
      {!!summaries.length && <section className="health-overview day-work-care" aria-label="Work and self-care summary">
        {summaries.map(row => <Link key={row.category} className="surface" to={(row.category === 'Work' ? '/work' : '/care') + '?date=' + date}>
          <span>{row.category}</span><strong>{row.done}/{row.total}</strong><small>{row.category === 'Work' ? 'Project tasks completed' : 'Daily items completed'}</small>
        </Link>)}
      </section>}
      {order ? (
        <div className="cards ordered-dashboard">
          {order.filter(widget => cards[widget] && !state.settings.hidden.includes(widget)).map(widget =>
            <div key={widget} className={widget === 'priorities' || widget === 'upcoming' ? 'full-widget' : undefined}>{cards[widget]}</div>
          )}
        </div>
      ) : <>
        {priorityCard}
        <div className="cards">{scheduleCard}{taskCard}{careCard}</div>
      </>}
      {reminderPanel}
    </>
  }

  return (
    <div className="cards">
      <DayCard name="schedule" count={plan.events.length}>
        <ul className="plan-list">
          {plan.events.map((event) => {
            const date = new Date(selected)
            date.setHours(event.hour, event.minute, 0, 0)
            return (
              <li key={event.title}>
                <time dateTime={date.toISOString()}>{formatDate(date, { timeStyle: 'short' })}</time>
                {event.title}
              </li>
            )
          })}
        </ul>
      </DayCard>
      <DayCard name="tasks" count={plan.tasks.length}>
        <Checklist items={plan.tasks} />
      </DayCard>
      <DayCard name="care" count={plan.care.length}>
        <Checklist items={plan.care} />
      </DayCard>
    </div>
  )
}
