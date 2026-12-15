import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { Plus, Search } from 'lucide-react'
import { priorities } from '../../db/schema'
import { usePlanner } from '../../app/planner'
import { dayKey, parseDay, offsetDay, supportedDate } from '../../lib/date'
import { taskRows, type View } from './domain'
import { TaskList } from './TaskList'
import list from '../../art/list.svg'

const views: View[] = ['All', 'Today', 'Upcoming', 'Overdue', 'Date']
export function Tasks({ today, selected }: { today: Date; selected: Date }) {
  const { state, edit } = usePlanner()
  const [params, setParams] = useSearchParams()
  const view = views.find((v) => v === params.get('view')) ?? (params.has('date') ? 'Date' : 'All')
  const tomorrow = offsetDay(today, 1)
  const addDate =
    view === 'Date' ? selected : view === 'Upcoming' && supportedDate(tomorrow) ? tomorrow : today
  const [limit, expand] = useState(100)
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  const [priority, setPriority] = useState('')
  const [status, setStatus] = useState('')
  const [sort, setSort] = useState('Manual')
  const ref = useRef<HTMLInputElement>(null)
  useEffect(() => {
    function find(e: KeyboardEvent) {
      if (
        e.key === '/' &&
        !document.querySelector('dialog[open]') &&
        !(e.target instanceof HTMLInputElement)
      ) {
        e.preventDefault()
        ref.current?.focus()
      }
    }
    window.addEventListener('keydown', find)
    return () => window.removeEventListener('keydown', find)
  }, [])
  const categories = Array.from(new Set(state.tasks.map((t) => t.category).filter(Boolean))).sort()
  const rows = taskRows(state, view, today, selected).filter(
    ({ task: t, completed }) =>
      (!priority || priority === t.priority) &&
      (!category || category === t.category) &&
      (!status || completed === (status === 'Completed')) &&
      [
        t.title,
        t.category,
        ...t.tags.map((tag) => '#' + tag),
        t.description,
        t.notes,
        ...t.subs.map((s) => s.title),
      ]
        .join(' ')
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
  )
  switch (sort) {
    case 'Due date':
      rows.sort((a, b) => (a.date + a.task.time).localeCompare(b.date + b.task.time))
      break
    case 'Title':
      rows.sort((a, b) => a.task.title.localeCompare(b.task.title))
      break
    case 'Priority':
      rows.sort((a, b) => priorities.indexOf(a.task.priority) - priorities.indexOf(b.task.priority))
      break
  }
  return (
    <section className="workspace">
      <div className="page-title">
        <h1>Tasks</h1>
        <button className="button dark" onClick={() => edit({ date: dayKey(addDate) })}>
          <Plus aria-hidden />
          Add task
        </button>
      </div>
      <div className="switches">
        {views.map((v) => (
          <button
            key={v}
            aria-pressed={v === view}
            onClick={() => setParams(v === 'Date' ? { date: dayKey(selected) } : { view: v })}
          >
            {v}
          </button>
        ))}
        {view === 'Date' && (
          <input
            type="date"
            aria-label="Task date"
            value={dayKey(selected)}
            onChange={(e) => {
              if (parseDay(e.target.value)) setParams({ date: e.target.value })
            }}
          />
        )}
      </div>
      <div className="surface panel">
        <div className="filters">
          <label className="find">
            <Search aria-hidden />
            <input
              ref={ref}
              aria-label="Search tasks"
              placeholder="Search tasks or #tags"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
          <select aria-label="Category" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">All categories</option>
            {Array.from(new Set([...categories, category]))
              .filter(Boolean)
              .map((c) => (
                <option key={c}>{c}</option>
              ))}
          </select>
          <select aria-label="Priority" value={priority} onChange={(e) => setPriority(e.target.value)}>
            <option value="">All priorities</option>
            {priorities.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
          <select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All statuses</option>
            <option>Open</option>
            <option>Completed</option>
          </select>
          <select aria-label="Sort by" value={sort} onChange={(e) => setSort(e.target.value)}>
            {['Manual', 'Due date', 'Priority', 'Title'].map((s) => (
              <option key={s} value={s}>
                Sort · {s}
              </option>
            ))}
          </select>
        </div>
        <p className="hint" role="status">
          {rows.length} {rows.length === 1 ? 'task' : 'tasks'}
          {view === 'Upcoming'
            ? ' · Next date per task after today'
            : view === 'Overdue'
              ? ' · Oldest missed date per task'
              : view === 'All'
                ? ' · One date per task or series'
                : ''}
        </p>
        {rows.length ? (
          <>
            <TaskList rows={rows.slice(0, limit)} manual={sort === 'Manual'} detail />
            {rows.length > limit && (
              <button className="button" onClick={() => expand(limit + 100)}>
                Show more tasks
              </button>
            )}
          </>
        ) : (
          <div className="empty">
            <img src={list} width="110" alt="" />
            <p>
              {!state.tasks.length
                ? 'Add a task to start your planner.'
                : search || priority || category || status
                  ? 'No matches. Try clearing a filter.'
                  : view === 'Overdue'
                    ? 'You’re all caught up.'
                    : 'No tasks here yet.'}
            </p>
          </div>
        )}
      </div>
      <p className="hint">
        Select a title to edit. In manual order, drag the handle or use the arrows to move a task. Press / to
        search or Alt+N to add.
      </p>
    </section>
  )
}
