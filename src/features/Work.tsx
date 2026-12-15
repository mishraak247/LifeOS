import { DailyWork } from './goals/DailyWork'
import { useSearchParams } from 'react-router'
import { useState } from 'react'
import { Folder, Star, Briefcase, Leaf, Plus, ArrowUp, ArrowDown } from 'lucide-react'
import { Dialog } from '../components/Dialog'
import { usePlanner } from '../app/planner'
import { colors, type Project } from '../db/schema'
import { dayKey } from '../lib/date'
import { moveCard } from './modules'
import { taskRows, type Row } from './tasks/domain'
import { TaskList } from './tasks/TaskList'

const icons = { Folder, Star, Briefcase, Leaf }
function project(date: string): Project {
  return {
    id: crypto.randomUUID(),
    title: '',
    date,
    deadline: '',
    status: 'Active',
    icon: 'Folder',
    color: 'Lavender',
    notes: '',
    description: '',
    columns: ['Backlog', 'To do', 'In progress', 'Done'],
  }
}
function ProjectForm({ initial, close }: { initial: Project; close: () => void }) {
  const { state, write, error, setError } = usePlanner()
  const [p, set] = useState(initial),
    [column, type] = useState(''),
    [confirm, ask] = useState(false)
  const exists = state.projects.some((item) => item.id === p.id)
  function field(k: keyof Project) {
    return {
      value: String(p[k]),
      onChange: (e: { target: { value: string } }) => set({ ...p, [k]: e.target.value }),
    }
  }
  function dismiss() {
    setError('')
    close()
  }
  async function save() {
    if (
      await write((d) => {
        d.projects = d.projects.filter((item) => item.id !== p.id)
        if (confirm) {
          for (const n of d.notes) if (n.project === p.id) delete n.project
          for (const t of d.tasks)
            if (t.projectId === p.id) {
              delete t.projectId
              delete t.column
            }
        } else d.projects.push(p)
      })
    )
      dismiss()
  }
  return (
    <Dialog title={confirm ? 'Delete project?' : exists ? 'Edit project' : 'New project'} onDismiss={dismiss}>
      {confirm ? (
        <>
          <p>
            Unlink all tasks and permanently remove this project and its notes? Task history will stay in
            LifeOS.
          </p>
          <div className="actions">
            <button className="button" onClick={() => ask(false)}>
              Cancel
            </button>
            <button className="button dark" onClick={() => void save()}>
              Confirm deletion
            </button>
          </div>
        </>
      ) : (
        <form
          className="editor"
          onSubmit={(e) => {
            e.preventDefault()
            void save()
          }}
        >
          <label className="wide">
            Project name
            <input required maxLength={160} {...field('title')} />
          </label>
          <label>
            Start date
            <input type="date" required {...field('date')} />
          </label>
          <label>
            Deadline
            <input type="date" min={p.date} {...field('deadline')} />
          </label>
          <label>
            Color
            <select {...field('color')}>
              {colors.map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
          <label>
            Icon
            <select {...field('icon')}>
              {Object.keys(icons).map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
          <label className="wide">
            Status
            <select {...field('status')}>
              {['Planning', 'Active', 'On hold', 'Complete', 'Archived'].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
          <label className="wide">
            Description
            <textarea maxLength={5000} {...field('description')} />
          </label>
          <label className="wide">
            Project notes
            <textarea maxLength={5000} {...field('notes')} />
          </label>
          <details className="wide">
            <summary>Board columns</summary>
            {p.columns.map((name, i) => (
              <div className="line" key={name}>
                <span>{name}</span>
                {[-1, 1].map((n) => (
                  <button
                    key={n}
                    aria-label={'Move ' + name + (n === 1 ? ' down' : ' up')}
                    className="icon-button"
                    type="button"
                    disabled={!p.columns[i + n]}
                    onClick={() => {
                      const columns = [...p.columns]
                      columns.splice(i, 1)
                      columns.splice(i + n, 0, name)
                      set({ ...p, columns })
                    }}
                  >
                    {n === 1 ? <ArrowDown /> : <ArrowUp />}
                  </button>
                ))}
              </div>
            ))}
            <div className="line">
              <input
                aria-label="Column name"
                placeholder="Column name"
                value={column}
                maxLength={40}
                onChange={(e) => type(e.target.value)}
              />
              <button
                className="button"
                type="button"
                disabled={!column.trim() || p.columns.includes(column.trim()) || p.columns.length >= 16}
                onClick={() => {
                  set({ ...p, columns: [...p.columns, column.trim()] })
                  type('')
                }}
              >
                Add column
              </button>
            </div>
          </details>
          <div className="actions wide">
            {exists && (
              <button type="button" className="danger text-button" onClick={() => ask(true)}>
                Delete
              </button>
            )}
            <button className="button dark">Save project</button>
          </div>
        </form>
      )}
      {error && <p role="alert">{error}</p>}
    </Dialog>
  )
}
export function Work({ selected }: { selected: Date }) {
  const { state, write, edit } = usePlanner()
  const [params] = useSearchParams()
  const chosen = state.projects.find((p) => p.id === params.get('project'))
  const [editor, open] = useState<Project | null>(null),
    [id, pick] = useState(chosen?.id ?? ''),
    [view, show] = useState(chosen ? 'List' : 'Overview'),
    [archived, archive] = useState(chosen?.status === 'Archived')
  const projects = state.projects
    .filter((p) => (p.status === 'Archived') === archived)
    .sort((a, b) => a.title.localeCompare(b.title))
  const p = projects.find((p) => p.id === id) ?? projects[0]
  const rows = taskRows(state, 'All', selected)
  const list = rows.filter((r) => r.task.projectId === p?.id)
  const [assign, setAssign] = useState('')
  const status = (r: Row) => (r.completed ? 'Done' : (r.task.column ?? 'To do'))
  const move = (row: Row, col: string) => void write((d) => moveCard(d, row, col))
  return (
    <section>
      <div className="page-title">
        <h1>Work</h1>
        <button className="button dark" onClick={() => open(project(dayKey(selected)))}>
          <Plus aria-hidden />
          New project
        </button>
      </div>
      <div className="switches">
        {['Overview', 'Daily plan', 'List', 'Kanban', 'Deadlines'].map((v) => (
          <button key={v} aria-pressed={view === v} onClick={() => show(v)}>
            {v}
          </button>
        ))}
        <label className="choice">
          <input type="checkbox" checked={archived} onChange={() => archive(!archived)} />
          Archived
        </label>
      </div>
      {view === 'Daily plan' ? <DailyWork selected={selected}/> : !projects.length ? (
        <div className="surface empty">
          <Folder />
          <p>
            {archived
              ? 'No archived projects.'
              : 'Create your first project to organize tasks and deadlines.'}
          </p>
        </div>
      ) : view === 'Overview' ? (
        <div className="tiles">
          {projects.map((item) => {
            const Icon = icons[item.icon]
            const group = rows.filter((r) => r.task.projectId === item.id),
              done = group.filter((r) => r.completed).length
            return (
              <article key={item.id} className="surface panel">
                <div className="line">
                  <span className={'badge ' + item.color}>
                    <Icon />
                  </span>
                  <small>{item.status}</small>
                </div>
                <h2>{item.title}</h2>
                <p>{item.description}</p>
                <small>
                  {item.date} {item.deadline && ' → ' + item.deadline}
                </small>
                <progress max={group.length || 1} value={done} aria-label="Task progress" />
                <small>
                  {done} of {group.length} complete
                </small>
                <div className="line">
                  <button
                    className="text-button"
                    onClick={() => {
                      pick(item.id)
                      show('List')
                    }}
                  >
                    Open project
                  </button>
                  <button className="button" onClick={() => open(item)}>
                    Edit
                  </button>
                </div>
              </article>
            )
          })}
        </div>
      ) : (
        p && (
          <>
            <div className="surface panel project-strip">
              <div className="bar">
                <select aria-label="Current project" value={p.id} onChange={(e) => pick(e.target.value)}>
                  {projects.map((q) => (
                    <option key={q.id} value={q.id}>
                      {q.title}
                    </option>
                  ))}
                </select>
                <button className="button" onClick={() => open(p)}>
                  Edit project
                </button>
                {!archived && (
                  <button
                    className="button dark"
                    onClick={() => edit({ date: dayKey(selected), projectId: p.id })}
                  >
                    Add task
                  </button>
                )}
              </div>
              {p.description && <small>{p.description}</small>}
              {p.notes && (
                <details>
                  <summary>Project notes</summary>
                  <p>{p.notes}</p>
                </details>
              )}
              <small>
                {p.status} ·{' '}
                <progress
                  aria-label="Project progress"
                  max={list.length || 1}
                  value={list.filter((r) => r.completed).length}
                />{' '}
                {p.deadline ? 'Due ' + p.deadline + ' · ' : ''}
                {list.filter((r) => r.completed).length} of {list.length} complete · As of {dayKey(selected)}
              </small>
              {!archived && rows.some((r) => !r.task.projectId) && (
                <div className="bar">
                  <select
                    aria-label="Existing task"
                    value={assign}
                    onChange={(e) => setAssign(e.target.value)}
                  >
                    <option value="">Assign an existing task</option>
                    {rows
                      .filter((r) => !r.task.projectId)
                      .map((r) => (
                        <option value={r.task.id} key={r.task.id}>
                          {r.task.title}
                        </option>
                      ))}
                  </select>
                  <button
                    className="button"
                    disabled={!assign}
                    onClick={() => {
                      void write((d) => {
                        d.tasks.find((t) => t.id === assign)!.projectId = p.id
                      })
                      setAssign('')
                    }}
                  >
                    Assign
                  </button>
                </div>
              )}
              {view !== 'Kanban' && (
                <TaskList
                  rows={view === 'Deadlines' ? [...list].sort((a, b) => a.date.localeCompare(b.date)) : list}
                  detail
                />
              )}
              {!list.length && <p className="hint">No tasks assigned yet.</p>}
            </div>
            {view === 'Kanban' && (
              <div className="board">
                {p.columns.map((col) => (
                  <section
                    className="lane"
                    key={col}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault()
                      const row = list.find((r) => r.task.id === e.dataTransfer.getData('application/x-card'))
                      if (row) move(row, col)
                    }}
                  >
                    <div className="bar">
                      <h2>
                        {col} · {list.filter((r) => status(r) === col).length}
                      </h2>
                      {!archived && col !== 'Done' && (
                        <button
                          aria-label={'Add task to ' + col}
                          className="icon-button"
                          onClick={() =>
                            edit({
                              date: dayKey(selected),
                              projectId: p.id,
                              column: col,
                            })
                          }
                        >
                          <Plus />
                        </button>
                      )}
                    </div>
                    {!list.some((r) => status(r) === col) && (
                      <p className="lane-empty">
                        {col === 'Done' ? 'Completed tasks appear here' : 'Drop a task here'}
                      </p>
                    )}
                    {list
                      .filter((r) => status(r) === col)
                      .map((row) => (
                        <article
                          className="surface"
                          key={row.task.id}
                          draggable
                          onDragStart={(e) => e.dataTransfer.setData('application/x-card', row.task.id)}
                        >
                          <TaskList rows={[row]} detail />
                          <select
                            aria-label={'Move ' + row.task.title}
                            value={col}
                            onChange={(e) => move(row, e.target.value)}
                          >
                            {p.columns.map((c) => (
                              <option key={c}>{c}</option>
                            ))}
                          </select>
                        </article>
                      ))}
                  </section>
                ))}
              </div>
            )}
          </>
        )
      )}
      {editor && <ProjectForm initial={editor} close={() => open(null)} />}
    </section>
  )
}
