import { rankResults } from '../lib/searchRank'
import { reminderDue } from '../features/productivity/domain'
import { supplementScheduled } from '../features/health/domain'
import { inspect } from '../db/living'
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { Bell, Search, Plus } from 'lucide-react'
import { usePlanner } from '../app/planner'
import { Dialog } from './Dialog'
import { dayKey } from '../lib/date'
import { scheduled } from '../db/schema'
import { prettyTime } from '../features/tasks/domain'
import { QuickCapture } from '../features/tasks/QuickCapture'

export function Tools({ search, finish }: { search: string; finish?: () => void }) {
  const { state, edit } = usePlanner()
  const [panel, set] = useState(''),
    [query, type] = useState(''), [now, setNow] = useState(Date.now), [limit, setLimit] = useState(40)
  useEffect(()=>{const tick=()=>setNow(Date.now());const timer=window.setInterval(tick,15000);document.addEventListener('visibilitychange',tick);return()=>{clearInterval(timer);document.removeEventListener('visibilitychange',tick)}},[])
  const personalReminders = state.reminders.filter(r=>r.completedAt===null&&reminderDue(r)<=now)
  const today = dayKey(new Date()),
    date = new URLSearchParams(search).get('date') ?? today
  const close = () => {
    set('')
    type('')
    setLimit(40)
    finish?.()
  }
  const results =
    panel === 'Search' && query.trim()
      ? rankResults([
          ...state.tasks.map((t) => ({
            name: t.title,
            kind: 'Task',
            path: '/tasks?date=' + t.date,
            extra: [t.description, t.notes, ...t.tags].join(' '),
          })),
          ...state.events.map((t) => ({
            name: t.title,
            kind: 'Event',
            path: '/calendar?date=' + t.date,
            extra: t.location + ' ' + t.description,
          })),
          ...state.projects.map((t) => ({
            name: t.title,
            kind: 'Project',
            path: '/work?project=' + t.id,
            extra: t.notes + ' ' + t.description,
          })),
          ...state.habits.map((t) => ({
            name: t.title,
            kind: t.kind,
            path: t.kind === 'Habit' ? '/habits' : t.kind === 'Tracker' ? '/trackers' : '/care',
            extra: t.category,
          })),
          ...state.lists.map((l) => ({
            name: l.title,
            kind: 'Shopping list',
            path: '/groceries?list=' + l.id,
            extra: l.notes,
          })),
          ...state.items.map((i) => ({
            name: i.title,
            kind: 'Grocery',
            path: '/groceries?list=' + i.listId,
            extra: i.notes + ' ' + i.category,
          })),
          ...state.meals.map((m) => ({
            name: m.title,
            kind: 'Meal',
            path: '/meals?date=' + m.date,
            extra: m.slot + ' ' + m.notes,
          })),
          ...state.recipes.map((r) => ({
            name: r.title,
            kind: 'Recipe',
            path: '/recipes?q=' + encodeURIComponent(r.title),
            extra: [r.tags, r.notes, r.category, ...r.ingredients.map((i) => i.title)].join(' '),
          })),
          ...state.moneyEntries.map(e=>({name:e.title,kind:e.kind==='income'?'Income':'Expense',path:'/money?date='+e.date,extra:e.category+' '+e.member+' '+e.currency})),
          ...state.moneyBills.map(b=>({name:b.title,kind:'Bill',path:'/money?date='+b.start,extra:b.category+' '+b.member+' '+b.currency})),
          ...state.principles.map(r=>({name:r.title,kind:'Rule',path:'/rules',extra:r.category+' '+r.description})),
          ...state.reminders.map(r=>({name:r.title,kind:'Reminder',path:'/reminders?date='+r.date,extra:r.notes})),
          ...state.advancedTrackers.map(t=>({name:t.title,kind:t.kind==='Choice'?'Choice tracker':'Numeric tracker',path:'/trackers',extra:t.kind==='Choice'?t.options.join(' · '):t.unit})),
          ...state.supplements.map(t=>({name:t.title,kind:'Supplement',path:'/supplements',extra:t.notes})),
          ...state.workoutPlans.map(t=>({name:t.title,kind:'Workout',path:'/fitness',extra:t.notes})),
          ...state.goals.map(g => ({ name: g.title, kind: 'Goal', path: '/goals?goal=' + g.id, extra: [g.category,g.description,...g.milestones.map(m=>m.title)].join(' ') })),
          ...state.visionBoards.map(b => ({ name: b.title, kind: 'Vision board', path: '/vision?board=' + b.id, extra: b.layers.map(l => l.text).join(' ') })),
          ...state.notes
            .filter((n) => !n.trash)
            .map((n) => ({
              name: n.title || 'Untitled',
              kind: 'Note',
              path: '/notebook?note=' + n.id,
              extra: n.tags + ' ' + inspect(n.doc).text,
            })),
          ...state.products.map((t) => ({
            name: t.title,
            kind: 'Product',
            path: '/products',
            extra: t.category,
          })),
        ], query)
      : []
  const reminders = state.habits
    .filter(
      (h) =>
        scheduled(h, today) &&
        h.time &&
        !state.checks.some((c) => c.habitId === h.id && c.date === today && c.done),
    )
    .sort((a, b) => a.time.localeCompare(b.time))
  const supplementReminders = state.supplements.filter(s=>supplementScheduled(s,today)&&s.time&&!s.logs.some(l=>l.date===today)).sort((a,b)=>a.time.localeCompare(b.time))
  return (
    <div className="utilities">
      <button className="icon-button" title="Search" aria-label="Search" onClick={() => set('Search')}>
        <Search />
      </button>
      <button
        className="icon-button"
        title="Quick add"
        aria-label="Quick add"
        onClick={() => set('Quick add')}
      >
        <Plus />
      </button>
      <button
        className="icon-button"
        title="Reminders"
        aria-label="Reminders"
        onClick={() => set('Reminders')}
      >
        <Bell />
        {reminders.length + supplementReminders.length + personalReminders.length || ''}
      </button>
      {panel && (
        <Dialog title={panel} onDismiss={close}>
          {panel === 'Search' ? (
            <>
              <input
                type="search"
                aria-label="Search LifeOS"
                placeholder="Tasks, events, projects, routines…"
                value={query}
                onChange={(e) => { type(e.target.value); setLimit(40) }}
              />
              {results.slice(0, limit).map((r, i) => (
                <Link key={i} className="result" onClick={close} to={r.path}>
                  {r.name}
                  <small>{r.kind}</small>
                </Link>
              ))}
              {results.length > limit && <button className="button" onClick={() => setLimit(n => n + 40)}>Show more ({results.length - limit} remaining)</button>}
              {!!query && !results.length && <p>No matches.</p>}
            </>
          ) : panel === 'Quick add' ? (
            <>
              <button
                className="text-button"
                onClick={() => {
                  close()
                  edit({ date })
                }}
              >
                Task
              </button>
              <Link className="result" onClick={close} to={'/reminders?new=1&date='+date}>Reminder</Link>
              {['calendar', 'care', 'habits', 'trackers'].map((r, i) => (
                <Link key={r} className="result" onClick={close} to={'/' + r + '?new=1&date=' + date}>
                  {['Event', 'Routine', 'Habit', 'Tracker'][i]}
                </Link>
              ))}
              <QuickCapture defaultDate={date} openEditor={({ date, title, time }) => {
                close()
                edit({ date, prefill: { title, ...(time === undefined ? {} : { time }) } })
              }} />
            </>
          ) : (
            <>
              {!reminders.length && !supplementReminders.length && !personalReminders.length && <p>No open reminders today.</p>}
              <Link className="result" onClick={close} to="/reminders">Manage reminders</Link>
              {personalReminders.map(r=><Link key={r.id} className="result" to="/reminders" onClick={close}>{r.title} · Due</Link>)}
              {supplementReminders.map(s=><Link key={s.id} className="result" to="/supplements" onClick={close}>{prettyTime(s.time,state.settings)} · {s.title}</Link>)}
              {reminders.map((h) => (
                <Link className="result" key={h.id} to="/" onClick={close}>
                  {prettyTime(h.time, state.settings)} · {h.title}
                </Link>
              ))}
            </>
          )}
        </Dialog>
      )}
    </div>
  )
}
