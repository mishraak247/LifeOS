import { ArchiveTrashButton } from '../components/ArchiveTrashButton'
import { HabitMatrix } from './health/HabitMatrix'
import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Plus } from 'lucide-react'
import { usePlanner } from '../app/planner'
import { scheduled, type Habit } from '../db/schema'
import { dayKey, formatDate, offsetDay, parseDay, weekOf } from '../lib/date'
import { Dialog } from '../components/Dialog'
import { habitStats, shift } from './modules'
import { HabitRow } from './HabitRow'
import { Products } from './Products'
import plant from '../art/plant.svg'

const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const all = [0, 1, 2, 3, 4, 5, 6]
function newHabit(date: string, kind: Habit['kind']): Habit {
  return {
    id: crypto.randomUUID(),
    kind,
    title: '',
    category: 'Personal',
    time: '',
    steps: [],
    archived: false,
    rules: [{ from: date, days: all, paused: false }],
  }
}
function RoutineForm({ initial, date, close }: { initial: Habit; date: string; close: () => void }) {
  const { state, write, error, setError } = usePlanner()
  const [h, set] = useState(initial)
  const exists = state.habits.some((item) => item.id === h.id)
  const last = h.rules.at(-1)!
  const [from, start] = useState(date < last.from ? last.from : date)
  const [days, pick] = useState(last.days),
    [steps, type] = useState(h.steps.join('\n'))
  function dismiss() {
    setError('')
    close()
  }
  return (
    <Dialog title={exists ? 'Edit routine' : 'New routine'} onDismiss={dismiss}>
      <form
        className="editor"
        onSubmit={async (e) => {
          e.preventDefault()
          const rules = h.rules.filter((r) => r.from < from)
          rules.push({ from, days, paused: last.paused })
          if (
            await write((d) => {
              d.habits = d.habits.filter((item) => item.id !== h.id)
              d.habits.push({
                ...h,
                stepLinks: h.stepLinks?.filter((x) =>
                  steps
                    .split('\n')
                    .map((s) => s.trim())
                    .includes(x.step),
                ),
                rules,
                steps: steps
                  .split('\n')
                  .map((s) => s.trim())
                  .filter(Boolean),
              })
            })
          )
            dismiss()
        }}
      >
        <label className="wide">
          Name
          <input
            required
            maxLength={160}
            value={h.title}
            onChange={(e) => set({ ...h, title: e.target.value })}
            placeholder="Reading, hydration, evening skincare…"
          />
        </label>
        <label>
          Group
          <select value={h.kind} onChange={(e) => set({ ...h, kind: e.target.value as Habit['kind'] })}>
            {['Morning', 'Evening', 'Skincare', 'Haircare', 'Custom', 'Habit', 'Tracker'].map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        </label>
        <label>
          Category
          <input
            required
            maxLength={160}
            value={h.category}
            onChange={(e) => set({ ...h, category: e.target.value })}
          />
        </label>
        <label>
          Schedule from
          <input
            type="date"
            required
            min={exists ? last.from : '0001-01-01'}
            value={from}
            onChange={(e) => start(e.target.value)}
          />
        </label>
        <label>
          In-app reminder
          <input type="time" value={h.time} onChange={(e) => set({ ...h, time: e.target.value })} />
        </label>
        <div className="wide">
          <div className="line">
            <button type="button" className="text-button" onClick={() => pick(all)}>
              Daily
            </button>
            <button
              type="button"
              className="text-button"
              onClick={() => pick([parseDay(from)?.getDay() ?? 1])}
            >
              Weekly
            </button>
          </div>
          <div className="checks">
            {weekdays.map((w, i) => (
              <button
                type="button"
                key={i}
                aria-pressed={days.includes(i)}
                onClick={() => pick(days.includes(i) ? days.filter((n) => n !== i) : [...days, i])}
              >
                {w}
              </button>
            ))}
          </div>
        </div>
        <label className="wide">
          Ordered steps, one per line
          <textarea value={steps} onChange={(e) => type(e.target.value)} />
        </label>
        {!!state.products.length && (
          <details className="wide">
            <summary>Products</summary>
            {[
              ...new Set(
                steps
                  .split('\n')
                  .map((s) => s.trim())
                  .filter(Boolean),
              ),
            ].map((step) => (
              <label key={step}>
                {step}
                <select
                  value={h.stepLinks?.find((x) => x.step === step)?.product ?? ''}
                  onChange={(e) => {
                    const links = (h.stepLinks ?? []).filter((x) => x.step !== step)
                    if (e.target.value) links.push({ step, product: e.target.value })
                    set({ ...h, stepLinks: links })
                  }}
                >
                  <option value="">No linked product</option>
                  {state.products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
                </select>
              </label>
            ))}
            {state.products.map((p) => (
              <label className="choice" key={p.id}>
                <input
                  type="checkbox"
                  checked={!!h.products?.includes(p.id)}
                  onChange={(e) =>
                    set({
                      ...h,
                      products: e.target.checked
                        ? [...(h.products ?? []), p.id]
                        : h.products?.filter((id) => id !== p.id),
                    })
                  }
                />
                {p.title}
              </label>
            ))}
          </details>
        )}
        <label className="wide">
          Notes
          <textarea
            value={h.notes ?? ''}
            maxLength={5000}
            onChange={(e) => set({ ...h, notes: e.target.value })}
          />
        </label>
        <button className="button dark wide" disabled={!days.length}>
          Save routine
        </button>
      </form>
      {error && <p role="alert">{error}</p>}
    </Dialog>
  )
}
export function Care({ selected, today, section }: { selected: Date; today: Date; section: Habit['kind'] }) {
  const { state, write } = usePlanner()
  const [params, setParams] = useSearchParams()
  const key = dayKey(selected)
  const [editor, open] = useState<Habit | null>(() => (params.has('new') ? newHabit(key, section) : null))
  const [archive, show] = useState(false)
  const first = { Monday: 1, Sunday: 0, Saturday: 6 }[state.settings.weekStart]
  const names = state.settings.dayNames ?? Array<string>(7).fill('')
  const [rename, ask] = useState(false)
  const history = useMemo(() => {
    const index = new Map<string, Set<string>>()
    for (const c of state.checks)
      if (c.done) {
        if (!index.has(c.habitId)) index.set(c.habitId, new Set())
        index.get(c.habitId)!.add(c.date)
      }
    return index
  }, [state.checks])
  const habits = state.habits.filter(
    (h) =>
      h.archived === archive &&
      (section === 'Morning' ? !['Habit', 'Tracker'].includes(h.kind) : h.kind === section),
  )
  function go(day: Date) {
    setParams({ date: dayKey(day) })
  }
  function pause(h: Habit, paused: boolean, archived = false) {
    void write((d) => {
      const item = d.habits.find((x) => x.id === h.id)!
      const rule = item.rules.at(-1)!
      let from = [dayKey(today), rule.from].sort()[1]!
      if (paused)
        for (const check of d.checks)
          if (check.habitId === h.id && check.date >= from) from = shift(check.date, 1)
      item.rules = item.rules.filter((r) => r.from < from)
      item.rules.push({ ...rule, from, paused })
      item.archived = archived
    })
  }
  const showingProducts = params.has('products')
  const careViews = <nav className="actions care-view-nav" aria-label="Self-care views">
    <Link to={'/care?date='+key} className={'button '+(!showingProducts?'dark':'')} aria-current={!showingProducts?'page':undefined}>Routine</Link>
    <Link to={'/care?date='+key+'&products=1'} className={'button '+(showingProducts?'dark':'')} aria-current={showingProducts?'page':undefined}>Products</Link>
  </nav>
  if (showingProducts) return <>{careViews}<Products /></>
  const scheduledHere = habits.filter(h=>scheduled(h,key))
  const completedHere = scheduledHere.filter(h=>history.get(h.id)?.has(key)).length
  return (
    <section>
      <div className="page-title">
        <h1>{section === 'Morning' ? 'Self-care' : section + 's'}</h1>
        <button className="button dark" onClick={() => open(newHabit(key, section))}>
          <Plus aria-hidden />
          Add {section === 'Morning' ? 'routine' : section.toLowerCase()}
        </button>
      </div>
      {section === 'Morning' && <>
        {careViews}
        {!archive && <p className="hint">{completedHere} of {scheduledHere.length} scheduled care routines complete</p>}
      </>}
      <div className="bar">
        <input
          aria-label="Care date"
          type="date"
          value={key}
          onChange={(e) => {
            const date = parseDay(e.target.value)
            if (date) go(date)
          }}
        />
        <strong>{names[selected.getDay()]}</strong>
        <button className="text-button" onClick={() => ask(true)}>
          Rename day
        </button>
        <label className="choice">
          <input type="checkbox" checked={archive} onChange={() => show(!archive)} />
          Archived
        </label>
      </div>
      {section === 'Morning' && <div className="actions care-week-actions" role="group" aria-label="Care week navigation">
        <button type="button" className="button" onClick={()=>go(offsetDay(selected,-7))}>Previous week</button>
        <button type="button" className="button" onClick={()=>go(today)}>Today</button>
        <button type="button" className="button" onClick={()=>go(offsetDay(selected,7))}>Next week</button>
      </div>}
      <div className="days care-week">
        {weekOf(selected, first).map((day) => (
          <button
            key={dayKey(day)}
            className="day"
            aria-pressed={key === dayKey(day)}
            onClick={() => go(day)}
          >
            {formatDate(day, { weekday: 'short' })}
            <span>{names[day.getDay()] || day.getDate()}</span>
          </button>
        ))}
      </div>
      {section === 'Habit' && !archive && <HabitMatrix selected={selected} today={today} />}
      {!habits.length && (
        <div className="surface empty">
          <img src={plant} width="110" alt="" />
          <p>{archive ? 'No archived routines.' : 'Choose a small ritual to begin.'}</p>
        </div>
      )}
      <div className="tiles routines">
        {habits.map((h) => {
          const done = history.get(h.id) ?? new Set<string>()
          const stats = habitStats(h, selected, done, first)
          const paused = h.rules.at(-1)!.paused
          const begin = new Date(selected)
          begin.setDate(1)
          const end = new Date(begin)
          end.setMonth(end.getMonth() + 1, 0)
          return (
            <article className="surface panel" key={h.id}>
              <div className="line">
                <small>
                  {h.kind} · {h.category}
                </small>
                <button className="text-button" onClick={() => open(h)}>
                  Edit
                </button>
              </div>
              {scheduled(h, key) ? (
                <HabitRow h={h} date={key} />
              ) : (
                <>
                  <h2>{h.title}</h2>
                  <small>{paused ? 'Paused' : 'Rest day'}</small>
                </>
              )}
              <div className="stats">
                <span>
                  Current <b>{stats.current}</b>
                </span>
                <span>
                  Longest <b>{stats.longest}</b>
                </span>
                <span>
                  Week{' '}
                  <b>
                    {stats.weekDone}/{stats.weekTotal}
                  </b>
                </span>
                <span>
                  Month{' '}
                  <b>
                    {stats.monthDone}/{stats.monthTotal}
                  </b>
                </span>
              </div>
              <small>{formatDate(selected, { month: 'long' })} · Select a day to review</small>
              <div className="heat">
                {Array.from({ length: 7 }, (_, i) => (
                  <small key={i}>{['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'][(i + first) % 7]}</small>
                ))}
                {Array.from({ length: (begin.getDay() + 7 - first) % 7 }, (_, i) => (
                  <span key={'pad' + i} />
                ))}
                {Array.from({ length: end.getDate() }, (_, i) => {
                  const date = offsetDay(begin, i),
                    k = dayKey(date)
                  const status = done.has(k)
                    ? 'complete'
                    : h.rules.findLast((rule) => rule.from <= k)?.paused
                      ? 'paused'
                      : !scheduled(h, k)
                        ? 'unscheduled'
                        : k > dayKey(today)
                          ? 'future'
                          : k < dayKey(today)
                            ? 'missed'
                            : 'planned'
                  return (
                    <button
                      key={k}
                      aria-label={i + 1 + ' · ' + k + ' ' + status}
                      title={k + ' · ' + status}
                      className={status === 'complete' ? 'hit' : status}
                      aria-pressed={k === key}
                      onClick={() => go(date)}
                    >
                      {i + 1}
                    </button>
                  )
                })}
              </div>
              <div className="line">
                {!archive && (
                  <button className="text-button" onClick={() => pause(h, !paused)}>
                    {paused ? 'Resume' : 'Pause'}
                  </button>
                )}
                <button className="text-button" onClick={() => pause(h, !archive, !archive)}>
                  {archive ? 'Restore' : 'Archive'}
                </button>
                {archive && <ArchiveTrashButton kind="habit" id={h.id} title={h.title} />}
              </div>
            </article>
          )
        })}
      </div>
      <p className="hint">
        Totals run through the selected day. Rest and paused days preserve streaks. A missed scheduled day
        breaks the streak once the next day begins.
      </p>
      {editor && (
        <RoutineForm
          initial={editor}
          date={key}
          close={() => {
            open(null)
            if (params.has('new')) go(selected)
          }}
        />
      )}
      {rename && (
        <Dialog title="Rename day" onDismiss={() => ask(false)}>
          <form
            className="editor"
            onSubmit={async (e) => {
              const updated = [...names]
              e.preventDefault()
              updated[selected.getDay()] = String(new FormData(e.currentTarget).get('label'))
              if (
                await write((d) => {
                  d.settings.dayNames = updated
                })
              )
                ask(false)
            }}
          >
            <label className="wide">
              Every {formatDate(selected, { weekday: 'long' })}
              <input name="label" defaultValue={names[selected.getDay()]} maxLength={40} />
            </label>
            <button className="button dark">Save name</button>
          </form>
        </Dialog>
      )}
    </section>
  )
}
