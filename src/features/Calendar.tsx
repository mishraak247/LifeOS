import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { usePlanner } from '../app/planner'
import { dayKey, formatDate, offsetDay, weekOf, supportedDate, parseDay } from '../lib/date'
import { scheduled, type Appointment } from '../db/schema'
import { calendarDay, moveEvent, checkHabit } from './modules'
import { rowsFor, prettyTime, toggle } from './tasks/domain'
import { reminderClock, remindersForDay } from './productivity/domain'
import { EventEditor } from './EventEditor'

export function Calendar({ selected, today }: { selected: Date; today: Date }) {
  const { state, write, edit } = usePlanner()
  const [params, setParams] = useSearchParams()
  const [view, show] = useState('Agenda')
  const [query, search] = useState(''),
    [category, filter] = useState('')
  const [tasks, showTasks] = useState(true),
    [care, showCare] = useState(true),
    [reminders, showReminders] = useState(true)
  const [editor, open] = useState<{ date: string; item?: Appointment } | null>(() =>
    params.has('new') ? { date: dayKey(selected) } : null,
  )
  const key = dayKey(selected),
    first = { Monday: 1, Sunday: 0, Saturday: 6 }[state.settings.weekStart]
  const month = new Date(selected)
  month.setDate(1)
  const start = view === 'Day' ? selected : weekOf(view === 'Month' ? month : selected, first)[0]!
  const count = view === 'Month' ? 42 : view === 'Day' ? 1 : 7
  const from = dayKey(start)
  const days = useMemo(() => {
    const startDate = parseDay(from)
    if (!startDate) return []
    return Array.from({ length: count }, (_, i) => {
      const day = offsetDay(startDate, i),
        date = dayKey(day)
      return {
        day,
        date,
        events: calendarDay(state, date),
        rows: rowsFor(state, date),
        habits: state.habits.filter((h) => scheduled(h, date)),
      }
    }).filter((r) => supportedDate(r.day))
  }, [state, from, count])
  const miniStart = dayKey(supportedDate(weekOf(month, first)[0]!) ? weekOf(month, first)[0]! : month)
  const mini = useMemo(
    () =>
      Array.from({ length: 42 }, (_, n) => {
        const day = offsetDay(parseDay(miniStart)!, n),
          date = dayKey(day)
        const events = calendarDay(state, date)
        return {
          date,
          day,
          events,
          marked:
            state.goals.some(g => g.status === 'Active' && g.deadline === date) ||
            remindersForDay(state.reminders, date).length ||
            state.lists.some((l) => l.date === date && !l.archived) ||
            events.length ||
            rowsFor(state, date).length ||
            state.habits.some((h) => scheduled(h, date)),
        }
      }).filter((r) => supportedDate(r.day)),
    [miniStart, state],
  )
  const highlights = mini
    .filter((d) => d.date.startsWith(key.slice(0, 7)))
    .flatMap((d) => d.events.filter((e) => e.origin === d.date))
    .slice(0, 5)
  const go = (date: Date) => {
    if (supportedDate(date)) setParams({ date: dayKey(date) })
  }
  function jump(n: number) {
    if (view === 'Month') {
      const next = new Date(month)
      next.setMonth(next.getMonth() + n)
      go(next)
    } else go(offsetDay(selected, n * count))
  }
  const matches = (...parts: string[]) => parts.join(' ').toLowerCase().includes(query.toLowerCase().trim())
  return (
    <section>
      <div className="page-title">
        <h1>Calendar</h1>
        <button className="button dark" onClick={() => open({ date: key })}>
          <Plus aria-hidden />
          New event
        </button>
      </div>
      <div className="bar">
        <h2>{formatDate(selected, { month: 'long', year: 'numeric' })}</h2>
        <button className="icon-button" aria-label="Previous period" onClick={() => jump(-1)}>
          <ChevronLeft />
        </button>
        <button className="button" onClick={() => go(today)}>
          Today
        </button>
        <button className="icon-button" aria-label="Next period" onClick={() => jump(1)}>
          <ChevronRight />
        </button>
        <input
          type="date"
          aria-label="Calendar date"
          value={key}
          onChange={(e) => {
            const d = parseDay(e.target.value)
            if (d) go(d)
          }}
        />
        <div className="switches">
          {['Month', 'Week', 'Day', 'Agenda'].map((v) => (
            <button key={v} aria-pressed={v === view} onClick={() => show(v)}>
              {v}
            </button>
          ))}
        </div>
      </div>
      <div className="calendar-tools">
        <input
          type="search"
          aria-label="Search calendar"
          placeholder="Search calendar"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
        <select aria-label="Filter events" value={category} onChange={(e) => filter(e.target.value)}>
          <option value="">All event categories</option>
          {[...new Set(state.events.map((e) => e.category))].map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <label className="choice">
          <input type="checkbox" checked={tasks} onChange={() => showTasks(!tasks)} />
          Tasks
        </label>
        <label className="choice">
          <input type="checkbox" checked={care} onChange={() => showCare(!care)} />
          Care
        </label>
        <label className="choice">
          <input type="checkbox" checked={reminders} onChange={() => showReminders(!reminders)} />
          Reminders
        </label>
      </div>
      <div className="cal-layout">
        <aside>
          <div className="surface month-rail">
            <div className="mini">
              {mini.slice(0, 7).map(({ day }) => (
                <b key={day.getDay()}>{formatDate(day, { weekday: 'short' })}</b>
              ))}
              {mini.map(({ date, day, marked }) => (
                <button
                  key={date}
                  className={
                    (marked ? 'marked ' : '') + (day.getMonth() === selected.getMonth() ? '' : 'dim')
                  }
                  aria-label={day.getDate() + ' · Open ' + date}
                  aria-pressed={key === date}
                  onClick={() => {
                    go(day)
                    show('Agenda')
                  }}
                >
                  {day.getDate()}
                </button>
              ))}
            </div>
            <small>• Planned day</small>
          </div>
          <section className="surface panel highlights">
            <h2>Monthly highlights</h2>
            {highlights.length ? (
              highlights.map(({ event: e, origin }) => (
                <button key={e.id + origin} onClick={() => open({ date: origin, item: e })}>
                  <b>{origin.slice(-2)}</b> {e.title}
                </button>
              ))
            ) : (
              <small>Use New event to add a highlight.</small>
            )}
          </section>
        </aside>
        <div className={'calendar ' + view}>
          {days.map(({ day, date, events, rows, habits }) => {
            const entries = events.filter(
              ({ event: e }) =>
                (!category || e.category === category) &&
                matches(e.title, e.description, e.location, e.category),
            )
            const visible = rows.filter(
              (r) => (r.task.category.toLowerCase() === 'care' ? care : tasks) && matches(r.task.title),
            )
            const trips = state.lists.filter((l) => !l.archived && l.date === date && matches(l.title))
            const routines = habits.filter((h) => care && matches(h.title))
            const deadlines = state.projects.filter(
              (p) => p.status !== 'Archived' && p.deadline === date && matches(p.title),
            )
            const goals = state.goals.filter(g => g.status === 'Active' && g.deadline === date && matches(g.title))
            const alerts = reminders ? remindersForDay(state.reminders, date).filter(r => matches(r.title, r.notes)) : []
            return (
              <section
                key={date}
                data-date={date}
                className={
                  'surface cell ' +
                  (date === key ? 'selected ' : '') +
                  (view === 'Month' && day.getMonth() !== month.getMonth() ? 'outside' : '')
                }
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault()
                  const [id, origin] = e.dataTransfer.getData('application/x-event').split('|')
                  if (id && origin && state.events.some((evt) => evt.id === id))
                    void write((s) => moveEvent(s, id, origin, date))
                }}
              >
                <div className="cell-top">
                  <button
                    aria-current={date === dayKey(today) ? 'date' : undefined}
                    onClick={() => {
                      go(day)
                      show('Day')
                    }}
                  >
                    {formatDate(day, {
                      day: 'numeric',
                      weekday: 'short',
                      ...(view === 'Month' ? {} : { month: 'short' }),
                    })}
                  </button>
                  <button aria-label={'Add event on ' + date} onClick={() => open({ date })}>
                    <Plus aria-hidden />
                  </button>
                </div>
                {trips.map((l) => (
                  <Link key={l.id} className="cal-row" to={'/groceries?list=' + l.id}>
                    Shopping · {l.title}
                  </Link>
                ))}
                {entries.map(({ event: e, origin, time }) => (
                  <button
                    className={'chip ' + e.color}
                    key={e.id}
                    draggable
                    onDragStart={(ev) => ev.dataTransfer.setData('application/x-event', e.id + '|' + origin)}
                    onClick={() => open({ date: origin, item: e })}
                  >
                    {e.time && (
                      <b>
                        {time ? prettyTime(time, state.settings) : 'Continues'}{' '}
                        {view !== 'Month' && ' – ' + prettyTime(e.finish, state.settings)} ·{' '}
                      </b>
                    )}
                    {e.title}
                    {view !== 'Month' && (
                      <small>
                        {e.category}
                        {e.location && ' · ' + e.location}
                      </small>
                    )}
                  </button>
                ))}
                {alerts.map(r => (
                  <Link key={r.id} className="cal-row" to={'/reminders?date=' + date + '&reminder=' + r.id}>
                    {prettyTime(reminderClock(r), state.settings)} · Reminder · {r.title}
                  </Link>
                ))}
                {goals.map(g => (
                  <Link className="cal-row" key={g.id} to={'/goals?goal=' + g.id}>Goal due · {g.title}</Link>
                ))}
                {deadlines.map((p) => (
                  <div className={'chip ' + p.color} key={p.id}>
                    Due · {p.title}
                  </div>
                ))}
                {visible.map((r) => (
                  <div className="cal-row" key={r.task.id}>
                    <input
                      type="checkbox"
                      aria-label={r.task.title}
                      checked={r.completed}
                      onChange={() => void write((d) => toggle(d, r))}
                    />
                    <button className={r.completed ? 'strike' : ''} onClick={() => edit({ row: r, date })}>
                      {prettyTime(r.task.time, state.settings)} {r.task.title}
                    </button>
                  </div>
                ))}
                {routines.map((h) => (
                  <label className="cal-row" key={h.id}>
                    <input
                      type="checkbox"
                      checked={state.checks.some((c) => c.habitId === h.id && c.date === date && c.done)}
                      onChange={() => void write((d) => checkHabit(d, h.id, date))}
                    />
                    {h.title}
                  </label>
                ))}
                {!trips.length &&
                  !entries.length &&
                  !visible.length &&
                  !routines.length &&
                  !deadlines.length &&
                  !goals.length &&
                  !alerts.length &&
                  view !== 'Month' && <small>Open day</small>}
              </section>
            )
          })}
        </div>
      </div>
      <p className="hint">
        Choose + on any day to plan a block. Drag an event to another date or open it and choose Move.
        Overlapping blocks stack in time order.
      </p>
      {editor && (
        <EventEditor
          {...editor}
          close={() => {
            open(null)
            if (params.has('new')) go(selected)
          }}
        />
      )}
    </section>
  )
}
