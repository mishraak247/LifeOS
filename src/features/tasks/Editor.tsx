import { moveToTrash } from '../../db/trash'
import { useState } from 'react'
import { Plus, Trash2, X } from 'lucide-react'
import { usePlanner } from '../../app/planner'
import { Dialog } from '../../components/Dialog'
import { frequencies, newTask, priorities, type Task } from '../../db/schema'
import { change, type Row } from './domain'

export function Editor({
  row,
  date,
  projectId,
  column,
  prefill,
}: {
  row?: Row
  date: string
  projectId?: string
  column?: string
  prefill?: { title: string; time?: string }
}) {
  const { state, edit, write, error, setError } = usePlanner()
  const [task, setTask] = useState<Task>(() =>
    row ? { ...row.task, date } : { ...newTask(date), projectId, column, ...(prefill && { title: prefill.title, time: prefill.time ?? '' }) },
  )
  const [tags, setTags] = useState(task.tags.join(', '))
  const [saving, setSaving] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const series = row && row.task.repeat !== 'none'
  const close = () => {
    edit(null)
    setError('')
  }
  function field(key: keyof Task) {
    return {
      value: String(task[key]),
      onChange: (e: { target: { value: string } }) => setTask({ ...task, [key]: e.target.value }),
    }
  }
  const categories = new Set([
    'Personal',
    'Work',
    'Care',
    ...state.tasks.map((t) => t.category).filter(Boolean),
  ])
  async function save() {
    if (saving) return
    setSaving(true)
    const draft = {
      ...task,
      until: task.repeat === 'none' ? '' : task.until,
      tags: Array.from(
        new Set(
          tags
            .split(',')
            .map((t) => t.trim().replace(/^#/, ''))
            .filter(Boolean),
        ),
      ),
    }
    if (await write((d) => change(d, draft, row?.date))) close()
    else setSaving(false)
  }
  return (
    <Dialog title={confirm ? 'Delete task?' : row ? 'Edit task' : 'Add task'} onDismiss={close}>
      {confirm && row ? (
        <>
          <p>
            Delete “{row.task.title}”
            {series ? ' for ' + date + ' and all later dates, including their progress' : ''}? You can restore it from Trash for 30 days.
          </p>
          <div className="actions">
            <button className="button" onClick={() => setConfirm(false)}>
              Cancel
            </button>
            <button
              className="button dark"
              onClick={async () => {
                const id = crypto.randomUUID()
                const target = { kind: 'task' as const, id: row.task.id, from: row.date }
                if (await write(d => moveToTrash(d, target, id), id)) close()
              }}
            >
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
          {series && (
            <span className="hint wide">Edits apply to this occurrence and all following dates.</span>
          )}
          <label className="wide">
            Task title
            <input
              {...field('title')}
              required
              maxLength={160}
              pattern=".*\S.*"
              placeholder="What would you like to do?"
            />
          </label>
          <label>
            Due date
            <input type="date" required min="0001-01-01" max="9999-12-31" {...field('date')} />
          </label>
          <label>
            Time (optional)
            <input type="time" {...field('time')} />
          </label>
          <label>
            Priority
            <select {...field('priority')}>
              {priorities.map((p) => (
                <option key={p}>{p}</option>
              ))}
            </select>
          </label>
          <label>
            Category
            <input list="categories" placeholder="Work, Care…" maxLength={40} {...field('category')} />
          </label>
          <datalist id="categories">
            {[...categories].map((c) => (
              <option key={c}>{c}</option>
            ))}
          </datalist>
          <label>
            Repeat
            <select {...field('repeat')}>
              {frequencies.map((f) => (
                <option key={f} value={f}>
                  {f[0]!.toUpperCase() + f.slice(1)}
                </option>
              ))}
            </select>
          </label>
          {task.repeat !== 'none' && (
            <label>
              Ends on (optional)
              <input type="date" min={task.date} max="9999-12-31" {...field('until')} />
            </label>
          )}
          <label className={task.repeat === 'none' ? '' : 'wide'}>
            Tags
            <input value={tags} placeholder="Comma separated" onChange={(e) => setTags(e.target.value)} />
          </label>
          <div className="wide">
            {task.subs.map((sub, i) => (
              <div key={sub.id} className="sub-editor">
                <input
                  required
                  maxLength={160}
                  placeholder="Subtask"
                  aria-label={'Subtask ' + (i + 1)}
                  value={sub.title}
                  onChange={(e) =>
                    setTask({
                      ...task,
                      subs: task.subs.map((s) => (s === sub ? { ...s, title: e.target.value } : s)),
                    })
                  }
                />
                <button
                  type="button"
                  className="icon-button"
                  aria-label={'Remove subtask ' + (i + 1)}
                  onClick={() =>
                    setTask({
                      ...task,
                      subs: task.subs.filter((s) => s !== sub),
                    })
                  }
                >
                  <X aria-hidden />
                </button>
              </div>
            ))}
            <button
              type="button"
              className="text-button"
              disabled={task.subs.length >= 100}
              onClick={() =>
                setTask({
                  ...task,
                  subs: [...task.subs, { id: crypto.randomUUID(), title: '' }],
                })
              }
            >
              <Plus aria-hidden />
              Add subtask
            </button>
          </div>
          <label className="wide">
            Project
            <select
              value={task.projectId ?? ''}
              onChange={(e) =>
                setTask({
                  ...task,
                  projectId: e.target.value || undefined,
                  column: undefined,
                })
              }
            >
              <option value="">No project</option>
              {state.projects
                .filter((p) => p.status !== 'Archived' || p.id === task.projectId)
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
            </select>
          </label>
          <details className="wide" open={!!task.description || !!task.notes}>
            <summary>More details</summary>
            <label className="wide">
              Description
              <textarea rows={2} maxLength={2000} {...field('description')} />
            </label>
            <label className="wide">
              Notes
              <textarea rows={2} maxLength={5000} {...field('notes')} />
            </label>
          </details>
          <div className="actions wide">
            {row && (
              <button type="button" className="text-button danger" onClick={() => setConfirm(true)}>
                <Trash2 aria-hidden />
                Delete
              </button>
            )}
            <button className="button" type="button" onClick={close}>
              Cancel
            </button>
            <button className="button dark" disabled={saving} type="submit">
              Save task
            </button>
          </div>
        </form>
      )}
      {error && <p role="alert">{error}</p>}
    </Dialog>
  )
}
