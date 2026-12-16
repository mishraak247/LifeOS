import { Guide, Welcome } from '../features/Guide'
import { restoreTrash } from '../db/trash'
import { Assistant } from '../features/assistant/Assistant'
import { FloatingAssistant } from '../features/assistant/FloatingAssistant'
import { FocusStatusChip } from '../features/productivity/FocusStatusChip'
import { activeFocus } from '../features/productivity/domain'
import { Rules } from '../features/productivity/Rules'
import { Reminders } from '../features/productivity/Reminders'
import { Fitness } from '../features/health/Fitness'
import { Supplements } from '../features/health/Supplements'
import { NumericTrackers } from '../features/health/Trackers'
import { HealthOverview } from '../features/health/HealthOverview'
import { Goals } from '../features/goals/Goals'
import { Money } from '../features/money/Money'
import { Groceries } from '../features/living/Groceries'
import { Recipes } from '../features/living/Recipes'
import { Meals } from '../features/living/Meals'
import { Calendar } from '../features/Calendar'
import { Work } from '../features/Work'
import { Care } from '../features/Care'
import { Products } from '../features/Products'
import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { Link, Route, Routes, useLocation, useNavigate } from 'react-router'
import { Header } from '../components/Header'
import { InvalidLocation, RouteRecovery } from '../components/Recovery'
import { DayCards } from '../features/home/DayCards'
import { DayNotes } from '../features/home/DayNotes'
import { Hero } from '../features/home/Hero'
import { WeekStrip } from '../features/home/WeekStrip'
import { sampleWeek } from '../features/home/sample'
import { Upcoming, UpcomingSummary } from '../features/week/Upcoming'
import { dayKey, formatDate, parseDay, relativeHome } from '../lib/date'
import { useClock } from '../lib/useClock'
import { PlannerDB } from '../db/repository'
import { blank, type Planner } from '../db/schema'
import { plannerDays } from '../features/tasks/domain'
import { Tasks } from '../features/tasks/Tasks'
import { Editor } from '../features/tasks/Editor'
import { Settings } from '../features/Settings'
import { PlannerContext, useStore } from './planner'

// These rich editors are loaded on demand. Shared validation remains eager,
 // and all emitted chunks are included in the verified offline release.
const Focus = lazy(() => import('../features/productivity/Focus').then(m=>({default:m.Focus})))
const Notebook = lazy(() => import('../features/living/Notebook').then(m=>({default:m.Notebook})))
const VisionBoard = lazy(() => import('../features/vision/VisionBoard').then(m=>({default:m.VisionBoard})))

const titles: Record<string, string> = {
  '/': 'Home',
  '/guide': 'Getting started and privacy',
  '/timer': 'Focus Timer',
  '/assistant': 'Assistant',
  '/rules': 'Life rules',
  '/reminders': 'Reminders',
  '/calendar': 'Calendar',
  '/groceries': 'Groceries',
  '/money': 'Money',
  '/goals': 'Goals',
  '/recipes': 'Recipes',
  '/meals': 'Meals',
  '/notebook': 'Notebook',
  '/vision': 'Vision board',
  '/work': 'Work',
  '/care': 'Self-care',
  '/habits': 'Habits',
  '/trackers': 'Trackers',
  '/products': 'Products',
  '/fitness': 'Fitness',
  '/supplements': 'Supplements',
  '/upcoming': 'Upcoming',
  '/tasks': 'Tasks',
  '/settings': 'Settings',
}
export function App({ initial = blank(), db }: { initial?: Planner; db?: PlannerDB }) {
  const [database] = useState(() => db ?? new PlannerDB())
  const today = useClock()
  const { pathname, search } = useLocation()
  const navigate = useNavigate()
  const input = new URLSearchParams(search).get('date')
  const selected = input === null ? today : parseDay(input)
  const [sampleStart, setSampleStart] = useState<Date | null>(null)
  const sample = sampleStart !== null
  // A fresh Date object on each render must not retrigger the task-opening effect.
  const date = dayKey(selected ?? today)
  const store = useStore(initial, database, sample)
  const { state, edit, editor, write, undo, setUndo, error, setError } = store
  useEffect(() => {
    if (pathname === '/tasks' && new URLSearchParams(search).has('new')) {
      void navigate('/tasks?date=' + date, { replace: true })
      edit({ date })
    }
  }, [pathname, search, edit, navigate, date])
  const planFor = useMemo(() => sampleStart ? sampleWeek(sampleStart) : plannerDays(state), [sampleStart, state])
  const title = selected ? (titles[pathname] ?? 'Page not found') : 'Date unavailable'
  const showAssistantDock = selected && !sample && Object.hasOwn(titles, pathname) && pathname !== '/assistant'
  const runningFocus = selected && !sample && Object.hasOwn(titles, pathname) ? activeFocus(state.focusRuns) : undefined
  const hasDock = Boolean(showAssistantDock || runningFocus)
  useEffect(() => {
    document.title = 'LifeOS · ' + title
  }, [title])
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if (sample || document.querySelector('dialog[open]')) return
      if (e.altKey && e.key.toLowerCase() === 'n') {
        e.preventDefault()
        edit({ date })
      }
    }
    window.addEventListener('keydown', shortcut)
    return () => window.removeEventListener('keydown', shortcut)
  }, [date, sample, edit])
  return (
    <PlannerContext.Provider value={store}>
      <a
        href="#main"
        className="skip"
        onClick={(e) => {
          e.preventDefault()
          document.getElementById('main')?.focus()
        }}
      >
        Skip to planner
      </a>
      <Header search={selected && input ? '?date=' + date : ''} sample={sample} />
      <main className={'frame'+(hasDock ? ' has-assistant-dock' : '')} id="main" tabIndex={-1}>
        {sampleStart && (
          <div className="sample-notice">
            <span role="status">Read-only sample week</span>
            <Link to={relativeHome(sampleStart, today)}>
              Starts {formatDate(sampleStart, { month: 'short', day: 'numeric' })}
            </Link>
            <button type="button" className="button" onClick={() => setSampleStart(null)}>Exit sample</button>
          </div>
        )}
        {!selected ? (
          <InvalidLocation invalidDate />
        ) : (
          <RouteRecovery key={pathname}><Suspense fallback={<p className="surface panel" role="status">Opening planner view…</p>}><Routes>
            {!sample && <Route path="/guide" element={<Guide startExample={() => {
              setSampleStart(selected)
              void navigate(relativeHome(selected, today))
            }} />} />}
            <Route
              path="/"
              element={
                <>
                  {!sample && <Welcome date={date} />}
                  <Hero selected={selected} today={today} plan={planFor(selected)} />
                  <WeekStrip selected={selected} today={today} planFor={planFor} />
                  {!sample &&
                    (state.meals.some((m) => m.date === date) ||
                      state.lists.some((l) => l.date === date && !l.archived)) && (
                      <div className="surface flow today-kitchen">
                        {state.meals
                          .filter((m) => m.date === date)
                          .map((m) => (
                            <Link key={m.id} to={'/meals?date=' + date}>
                              <small>{m.slot}</small> {m.title}
                            </Link>
                          ))}
                        {state.lists
                          .filter((l) => l.date === date && !l.archived)
                          .map((l) => (
                            <Link key={l.id} to={'/groceries?list=' + l.id}>
                              Shopping · {l.title}
                            </Link>
                          ))}
                      </div>
                    )}
                  {!sample && <HealthOverview date={date} />}
                  {!sample && <DayNotes date={date} />}
                  <DayCards plan={planFor(selected)} selected={selected} today={today} upcoming={
                    !sample && state.settings.widgetOrder ? <UpcomingSummary selected={selected} today={today} planFor={planFor} search={search} /> : undefined
                  } />
                  {(sample || !state.settings.widgetOrder) && !state.settings.hidden.includes('upcoming') && (
                    <UpcomingSummary selected={selected} today={today} planFor={planFor} search={search} />
                  )}
                  {state.settings.hidden.length === 5 && (
                    <Link className="button" to="/settings">
                      Show dashboard widgets
                    </Link>
                  )}
                </>
              }
            />
            <Route
              path="/upcoming"
              element={<Upcoming selected={selected} today={today} planFor={planFor} search={search} />}
            />
            {!sample && <Route path="/tasks" element={<Tasks today={today} selected={selected} />} />}
            {!sample && <Route path="/settings" element={<Settings />} />}
            {!sample && (
              <>
                <Route
                  path="/calendar"
                  element={
                    <Calendar
                      key={search.includes('new=') ? 'new' : 'calendar'}
                      selected={selected}
                      today={today}
                    />
                  }
                />
                <Route path="/work" element={<Work key={search} selected={selected} />} />
                <Route
                  path="/care"
                  element={
                    <Care
                      key={pathname + (search.includes('new=') ? 'new' : '')}
                      section="Morning"
                      selected={selected}
                      today={today}
                    />
                  }
                />
                <Route
                  path="/habits"
                  element={
                    <Care
                      key={pathname + (search.includes('new=') ? 'new' : '')}
                      section="Habit"
                      selected={selected}
                      today={today}
                    />
                  }
                />
                <Route
                  path="/trackers"
                  element={
                    <><NumericTrackers key={date} selected={selected} /><Care
                      key={pathname + (search.includes('new=') ? 'new' : '')}
                      section="Tracker"
                      selected={selected}
                      today={today}
                    /></>
                  }
                />
                <Route path="/timer" element={<Focus />} />
                <Route path="/assistant" element={<Assistant key={date} selected={selected} />} />
                <Route path="/rules" element={<Rules selected={selected} />} />
                <Route path="/reminders" element={<Reminders key={search} selected={selected} />} />
                <Route path="/fitness" element={<Fitness key={date} selected={selected} />} />
                <Route path="/supplements" element={<Supplements key={date} selected={selected} today={today} />} />
                <Route path="/goals" element={<Goals key={search} selected={selected} />} />
                <Route path="/money" element={<Money key={search} selected={selected} />} />
                <Route path="/groceries" element={<Groceries key={search} selected={selected} />} />
                <Route path="/meals" element={<Meals key={search} selected={selected} />} />
                <Route path="/recipes" element={<Recipes key={search} />} />
                <Route path="/notebook" element={<Notebook key={search} />} />
                <Route path="/vision" element={<VisionBoard />} />
                <Route path="/products" element={<Products />} />
              </>
            )}
            <Route path="*" element={<InvalidLocation />} />
          </Routes></Suspense></RouteRecovery>
        )}
        {editor && !sample && <Editor {...editor} />}
        {!sample && !editor && error && (
          <div role="alert" className="toast">
            {error}
            <button className="button" onClick={() => setError('')}>
              Dismiss
            </button>
          </div>
        )}
        {!sample && !editor && undo && !error && (
          <div className="toast" role="status">
            {'trashId' in undo ? 'Item moved to Trash' : 'Changes saved'}
            <button className="button" onClick={() => void write(d => {
              if ('trashId' in undo) restoreTrash(d, undo.trashId)
              else Object.assign(d, undo.snapshot)
            })}>
              Undo
            </button>
            <button className="icon-button" aria-label="Dismiss" onClick={() => setUndo(null)}>
              ×
            </button>
          </div>
        )}
      </main>
      {hasDock && <div className="planner-dock" role="group" aria-label="Planner shortcuts">
        {runningFocus && <FocusStatusChip key={runningFocus.id} run={runningFocus} date={date} />}
        {showAssistantDock && selected && <FloatingAssistant key={pathname+search} selected={selected} />}
      </div>}
      {!sample && <footer className={'frame site-footer'+(hasDock ? ' has-assistant-dock' : '')}><Link to={selected && input ? `/guide?date=${date}` : `/guide`}>Help, privacy &amp; terms</Link><span>LifeOS 1.0.0</span></footer>}
    </PlannerContext.Provider>
  )
}
