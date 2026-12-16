import { rankResults, type SearchRecord } from '../lib/searchRank'
import { inspect } from '../db/living'
import { useEffect, useMemo, useState, type KeyboardEvent } from 'react'
import { Link } from 'react-router'
import { Bell, Search, Plus, MessageSquare, CalendarDays, CheckCircle2, Heart, LayoutTemplate, Notebook, Wallet } from 'lucide-react'
import { usePlanner } from '../app/planner'
import { Dialog } from './Dialog'
import { dayKey } from '../lib/date'
import { parseDay } from '../lib/date'
import { prettyDate, prettyTime } from '../features/tasks/domain'
import { QuickCapture } from '../features/tasks/QuickCapture'
import { maxNotices, noticeEvent, noticeKey, noticeKinds, noticesFor, readNotices, writeNotices } from './notification-center'
import { FeedbackReport } from './FeedbackReport'
import { QuickAddActions } from './QuickAddActions'

export function Tools({ search, finish }: { search: string; finish?: () => void }) {
  const { state, edit } = usePlanner()
  const [panel, set] = useState(''),
    [query, type] = useState(''), [now, setNow] = useState(Date.now), [limit, setLimit] = useState(40)
  useEffect(()=>{const tick=()=>setNow(Date.now());const timer=window.setInterval(tick,15000);document.addEventListener('visibilitychange',tick);return()=>{clearInterval(timer);document.removeEventListener('visibilitychange',tick)}},[])
  const [noticePrefs, setNoticePrefs] = useState(readNotices)
  const [noticeMessage, setNoticeMessage] = useState('')
  const [noticeLimit, setNoticeLimit] = useState(40)
  useEffect(() => {
    const refresh = () => setNoticePrefs(readNotices())
    const storage = (event: StorageEvent) => { if (event.key === noticeKey || event.key === null) refresh() }
    window.addEventListener(noticeEvent, refresh)
    window.addEventListener('storage', storage)
    return () => {
      window.removeEventListener(noticeEvent, refresh)
      window.removeEventListener('storage', storage)
    }
  }, [])
  const notices = useMemo(() => noticesFor(state, now), [state, now])
  const read = new Set(noticePrefs.read)
  const cleared = new Set(noticePrefs.cleared)
  const enabledNotices = notices.filter(n => !noticePrefs.muted.includes(n.kind))
  const shownNotices = enabledNotices.slice(0, maxNotices).filter(n => !cleared.has(n.id))
  const unread = shownNotices.filter(n => !read.has(n.id)).length
  const badgeText = unread > 99 ? '99+' : String(unread)
  function changeNotices(update: Parameters<typeof writeNotices>[0]) {
    const saved = writeNotices(update)
    setNoticeMessage(saved ? '' : 'Notification preferences could not be saved on this device.')
  }
  const today = dayKey(new Date()),
    date = new URLSearchParams(search).get('date') ?? today
  const close = () => {
    set('')
    type('')
    setLimit(40)
    setNoticeLimit(40)
    setNoticeMessage('')
    finish?.()
  }
  const results: SearchRecord[] =
    panel === 'Search' && query.trim()
      ? rankResults([
          ...state.tasks.map((t) => ({
            name: t.title,
            kind: 'Task',
            path: '/tasks?date=' + t.date, date: t.date,
            extra: [t.description, t.notes, ...t.tags].join(' '),
          })),
          ...state.events.map((t) => ({
            name: t.title,
            kind: 'Event',
            path: '/calendar?date=' + t.date, date: t.date,
            extra: t.location + ' ' + t.description,
          })),
          ...state.projects.map((t) => ({
            name: t.title,
            kind: 'Project',
            path: '/work?project=' + t.id, date: t.deadline,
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
            path: '/groceries?list=' + l.id, date: l.date,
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
            path: '/meals?date=' + m.date, date: m.date,
            extra: m.slot + ' ' + m.notes,
          })),
          ...state.recipes.map((r) => ({
            name: r.title,
            kind: 'Recipe',
            path: '/recipes?q=' + encodeURIComponent(r.title),
            extra: [r.tags, r.notes, r.category, ...r.ingredients.map((i) => i.title)].join(' '),
          })),
          ...state.moneyEntries.map(e=>({name:e.title,kind:e.kind==='income'?'Income':'Expense',path:'/money?date='+e.date,date:e.date,extra:e.category+' '+e.member+' '+e.currency})),
          ...state.moneyBills.map(b=>({name:b.title,kind:'Bill',path:'/money?date='+b.start,date:b.start,extra:b.category+' '+b.member+' '+b.currency})),
          ...state.principles.map(r=>({name:r.title,kind:'Rule',path:'/rules',extra:r.category+' '+r.description})),
          ...state.reminders.map(r=>({name:r.title,kind:'Reminder',path:'/reminders?date='+r.date,date:r.date,extra:r.notes})),
          ...state.advancedTrackers.map(t=>({name:t.title,kind:t.kind==='Choice'?'Choice tracker':'Numeric tracker',path:'/trackers',extra:t.kind==='Choice'?t.options.join(' · '):t.unit})),
          ...state.supplements.map(t=>({name:t.title,kind:'Supplement',path:'/supplements',extra:t.notes})),
          ...state.workoutSessions.map(t=>({name:t.title,kind:'Workout session',path:'/fitness?date='+t.date,date:t.date,extra:[t.notes,...t.exercises.map(e=>e.title)].join(' ')})),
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
  const grouped = new Map<string, SearchRecord[]>()
  for (const result of results.slice(0, limit)) {
    const group = grouped.get(result.kind)
    if (group) group.push(result)
    else grouped.set(result.kind, [result])
  }
  function moveSearchFocus(event: KeyboardEvent<HTMLDivElement>) {
    if (!['ArrowDown', 'ArrowUp'].includes(event.key) || !(event.target instanceof HTMLElement)) return
    const links = [...event.currentTarget.querySelectorAll<HTMLAnchorElement>('a.result')]
    const index = links.findIndex(link => link === event.target)
    if (!links.length || (index < 0 && !(event.target instanceof HTMLInputElement))) return
    event.preventDefault()
    if (event.key === 'ArrowUp' && index === 0) event.currentTarget.querySelector('input')?.focus()
    else links[index < 0 ? (event.key === 'ArrowUp' ? links.length - 1 : 0) : Math.min(links.length - 1, index + (event.key === 'ArrowDown' ? 1 : -1))]?.focus()
  }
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
        title="Notifications"
        aria-label={unread ? 'Notifications, ' + badgeText + ' unread' : 'Notifications'}
        onClick={() => set('Notifications')}
      >
        <Bell />
        {unread > 0 && <span className="notice-badge" aria-hidden>{badgeText}</span>}
      </button>
      <button className="icon-button" title="Feedback" aria-label="Feedback" onClick={() => set('Feedback')}>
        <MessageSquare aria-hidden="true" />
      </button>
      {panel === 'Feedback' && <FeedbackReport close={close} />}
      {panel && panel !== 'Feedback' && (
        <Dialog title={panel} onDismiss={close}>
          {panel === 'Search' ? (
            <div className="search-panel" onKeyDown={moveSearchFocus}>
              <input
                type="search"
                autoFocus
                maxLength={256}
                aria-label="Search LifeOS"
                placeholder="Tasks, events, projects, routines…"
                value={query}
                onChange={(e) => { type(e.target.value); setLimit(40) }}
              />
              {!query.trim() && <p className="hint">Find tasks, notes, meals and more. Search stays on this device.</p>}
              {!!query.trim() && <p className="hint" role="status">{results.length ? results.length + (results.length === 1 ? ' result' : ' results') : 'No matches.'}</p>}
              {Array.from(grouped, ([kind, matches]) => {
                const Icon = kind === 'Task' || kind === 'Reminder' ? CheckCircle2 : kind === 'Note' ? Notebook : kind === 'Event' ? CalendarDays : ['Income', 'Expense', 'Bill'].includes(kind) ? Wallet : /fitness|workout|habit|track/i.test(kind) ? Heart : LayoutTemplate
                return <section key={kind} className="search-group" aria-label={kind}>
                  <h3>{kind}</h3>
                  {matches.map((result, index) => {
                    const resultDate = result.date ? parseDay(result.date) : null
                    return <Link key={index} className="result" onClick={close} to={result.path}>
                      <Icon aria-hidden="true" />
                      <span>{result.name}</span>
                      {resultDate && <time dateTime={result.date}>{prettyDate(resultDate, state.settings)}</time>}
                    </Link>
                  })}
                </section>
              })}
              {results.length > limit && <button className="button" onClick={() => setLimit(n => n + 40)}>Show more ({results.length - limit} remaining)</button>}
            </div>
          ) : panel === 'Quick add' ? (
            <>
              <QuickAddActions date={date} onClose={close} onTask={()=>{close();edit({date})}} />
              <QuickCapture defaultDate={date} openEditor={({ date, title, time }) => {
                close()
                edit({ date, prefill: { title, ...(time === undefined ? {} : { time }) } })
              }} />
            </>
          ) : (
            <>
              <p className="hint">In-app notices only. LifeOS cannot reliably alert you while the app is closed.</p>
              <div className="data-actions">
                <button className="button" type="button" disabled={!unread} onClick={() => changeNotices(current => ({ ...current, read: [...shownNotices.map(item => item.id), ...current.read] }))}>Mark all read</button>
                <button className="button" type="button" disabled={!shownNotices.length} onClick={() => changeNotices(current => ({ ...current, cleared: [...shownNotices.map(item => item.id), ...current.cleared] }))}>Clear visible</button>
              </div>
              <details className="notice-preferences">
                <summary>Notification preferences</summary>
                {noticeKinds.map(kind => <label key={kind} className="choice"><input type="checkbox" checked={!noticePrefs.muted.includes(kind)} onChange={event => {
                  const enabled = event.target.checked
                  changeNotices(current => ({ ...current, muted: enabled ? current.muted.filter(value => value !== kind) : [...current.muted, kind] }))
                }} />{kind}</label>)}
              </details>
              <Link className="result" onClick={close} to="/reminders">Manage reminders</Link>
              {noticeMessage && <p role="status">{noticeMessage}</p>}
              {enabledNotices.length > maxNotices && <p className="hint">Showing the first {maxNotices} notices. See the relevant planner section for all records.</p>}
              {shownNotices.length ? <p className="hint" role="status">{unread} unread</p> : <p>No notifications. Your planner records are unchanged.</p>}
              <ul className="notice-list">
                {shownNotices.slice(0, noticeLimit).map(item => {
                  const date = parseDay(item.date)
                  return <li key={item.id}>
                    <Link onClick={() => {
                      changeNotices(current => ({ ...current, read: [item.id, ...current.read] }))
                      close()
                    }} to={item.path}>
                      {!read.has(item.id) && <><span className="notice-dot" aria-hidden="true" /><span className="sr-only">Unread: </span></>}
                      <strong>{item.title}</strong>
                      <small>{item.detail}{date ? ' · ' + prettyDate(date, state.settings) : ''}{item.time ? ' · ' + prettyTime(item.time, state.settings) : ''}</small>
                    </Link>
                    <button className="button" type="button" disabled={read.has(item.id)} aria-label={'Mark ' + item.title + ' read'} onClick={() => changeNotices(current => ({ ...current, read: [item.id, ...current.read] }))}>Mark read</button>
                  </li>
                })}
              </ul>
              {shownNotices.length > noticeLimit && <button className="button" type="button" onClick={() => setNoticeLimit(current => current + 40)}>Show more</button>}
            </>
          )}
        </Dialog>
      )}
    </div>
  )
}
