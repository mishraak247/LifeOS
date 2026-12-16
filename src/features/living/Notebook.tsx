import { moveToTrash, permanentlyRemove, restoreTrash } from '../../db/trash'
import { unexpiredTrash } from '../../db/trash-lifecycle'
import { deleteNoteDraft } from './draft'
import { DrawingPad } from '../productivity/DrawingPad'
import { dayKey, parseDay } from '../../lib/date'
import { useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { NotebookPen, FolderPlus, Copy, Trash2, Star, Pin, Plus } from 'lucide-react'
import { usePlanner } from '../../app/planner'
import { inspect, type Note } from '../../db/living'
import { templates, makeNote } from './templates'
import { EmergencyImport } from './EmergencyImport'
import { Paper } from './Paper'
export function Notebook() {
  const { state, write } = usePlanner(),
    [params] = useSearchParams()
  const [mode, filter] = useState('All notes'),
    [folder, pick] = useState(''),
    [id, open] = useState(params.get('note') || ''),
    [q, search] = useState(''),
    [template, select] = useState('Blank note'),
    [limit, show] = useState(50),
    [drawingMode, setDrawingMode] = useState(false)
  const [creatingFolder, setCreatingFolder] = useState(false)
  const folderCreation = useRef(false)
  const [creatingDayNote, setCreatingDayNote] = useState(false)
  const dayNoteCreation = useRef(false)
  const [folderMessage, setFolderMessage] = useState('')
  const titleRevision = useRef(0)
  const [titleSave, setTitleSave] = useState<{ id: string; message: string }>()
  const date = params.get('date')
  const routeDay = date && parseDay(date) ? date : dayKey(new Date())
  const [dayFilter, setDayFilter] = useState(routeDay)
  const selectedDay = mode === 'Day notes' ? dayFilter : routeDay
  const composingDayNote = mode === 'Day notes' || (params.get('compose') === 'day-note' && Boolean(date && parseDay(date)))
  const trash = mode === 'Trash'
  const owned = new Map(state.trash.flatMap(row => row.payload.kind === 'notebook-note' ? [[row.payload.noteId,row] as const] : []))
  const visibleNoteTrash = new Set(unexpiredTrash(state.trash).flatMap(row => row.payload.kind === 'notebook-note' ? [row.payload.noteId] : []))
  const folderOwned = new Set(state.trash.flatMap(row => row.payload.kind === 'notebook-folder' ? row.payload.notes.map(n => n.noteId) : []))
  const showTrashNote = (n: Note) => !trash || (!folderOwned.has(n.id) && (!owned.has(n.id) || visibleNoteTrash.has(n.id)))
  function path(key: string): string {
    const f = state.folders.find((x) => x.id === key)
    return f ? (f.parent ? path(f.parent) + ' / ' : '') + f.title : ''
  }
  const folders = state.folders
    .map((f) => ({ id: f.id, name: path(f.id) }))
    .sort((a, b) => a.name.localeCompare(b.name))
  const rows = state.notes
    .filter(
      (n) =>
        n.trash === trash && showTrashNote(n) &&
        (!folder || n.folder === folder) &&
        (mode !== 'Favorites' || n.favorite) &&
        (mode !== 'Pinned' || n.pinned) &&
        (mode !== 'Day notes' || n.day === selectedDay) &&
        (!q || [n.title, n.tags, inspect(n.doc).text].join(' ').toLowerCase().includes(q.toLowerCase())),
    )
    .sort(
      (a, b) =>
        (mode === 'Recent' ? 0 : Number(b.pinned) - Number(a.pinned)) || b.updated.localeCompare(a.updated),
    )
  const note = state.notes.find((n) => n.id === id && n.trash === trash && showTrashNote(n) && (mode !== 'Day notes' || n.day === selectedDay)) ?? rows[0]
  function reset() {
    open('')
    show(50)
  }
  async function add(n: Note) {
    if (
      await write((s) => {
        s.notes.push(n)
      })
    ) {
      filter('All notes')
      pick(n.folder ?? '')
      search('')
      open(n.id)
    }
  }
  async function addDayNote() {
    if (folderCreation.current || dayNoteCreation.current || !composingDayNote) return
    dayNoteCreation.current = true
    setCreatingDayNote(true)
    try {
      await add({ ...makeNote(template, folder || undefined), day: selectedDay })
    } finally {
      dayNoteCreation.current = false
      setCreatingDayNote(false)
    }
  }
  function openCopy(id: string) {
    filter('All notes')
    pick('')
    search('')
    setDrawingMode(false)
    open(id)
  }
  function change(fields: Partial<Note>) {
    if (!note) return
    return write((s) => {
      Object.assign(
        s.notes.find((n) => n.id === note.id)!,
        fields,
        { updated: new Date().toISOString() },
      )
    })
  }
  const options = (
    <>
      {folders.map((f) => (
        <option key={f.id} value={f.id}>
          {f.name}
        </option>
      ))}
    </>
  )
  const task = state.tasks.find((t) => t.id === note?.task)
  return (
    <>
      <div className="flow notebook-head">
        <h1 className="grow">Notebook</h1>
        <EmergencyImport onSaved={openCopy} />
        <select aria-label="Note template" value={template} onChange={(e) => select(e.target.value)}>
          {Object.keys(templates).map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
        <button className="button dark" autoFocus={params.get('quick') === 'note'} disabled={creatingFolder} onClick={() => { if (!folderCreation.current) void add(makeNote(template, folder || undefined)) }}>
          <Plus />
          New note
        </button>
        {composingDayNote && (
          <button type="button" className="button" disabled={creatingFolder || creatingDayNote}
            onClick={() => void addDayNote()}>
            <Plus />
            New day note for {selectedDay}
          </button>
        )}
      </div>
      <div className="split notebook">
        <aside className="surface panel">
          <input
            type="search"
            aria-label="Search notebook"
            placeholder="Search notes and tags"
            value={q}
            onChange={(e) => {
              search(e.target.value)
              reset()
            }}
          />
          <div className="flow">
            <select
              aria-label="Show notes"
              value={mode}
              onChange={(e) => {
                filter(e.target.value)
                pick('')
                reset()
              }}
            >
              {['All notes', 'Recent', 'Pinned', 'Favorites', 'Day notes', 'Trash'].map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
            <button
              className="icon-button"
              aria-label="New folder"
              disabled={creatingFolder}
              onClick={async () => {
                if (folderCreation.current) return
                const title = prompt(folder ? 'Subfolder in ' + path(folder) : 'Folder name')?.trim()
                if (!title) return
                const key = crypto.randomUUID()
                folderCreation.current = true
                setCreatingFolder(true)
                try {
                  if (await write((s) => {
                    s.folders.push({ id: key, title, parent: folder || undefined })
                  })) {
                    pick(key)
                    filter('All notes')
                    reset()
                  }
                } finally {
                  folderCreation.current = false
                  setCreatingFolder(false)
                }
              }}
            >
              <FolderPlus />
            </button>
          </div>
          {mode === 'Day notes' && (
            <label>
              Day note date
              <input
                type="date"
                value={selectedDay}
                onChange={(e) => {
                  if (!parseDay(e.target.value)) return
                  setDayFilter(e.target.value)
                  reset()
                }}
              />
            </label>
          )}
          <select
            aria-label="Folder navigation"
            value={folder}
            onChange={(e) => {
              pick(e.target.value)
              reset()
            }}
          >
            <option value="">All folders</option>
            {options}
          </select>
          {folder && (
            <div className="flow">
              <button
                className="text-button"
                onClick={() => {
                  const title = prompt(
                    'Rename folder',
                    state.folders.find((f) => f.id === folder)?.title,
                  )?.trim()
                  if (title)
                    void write((s) => {
                      s.folders.find((f) => f.id === folder)!.title = title
                    })
                }}
              >
                Rename
              </button>
              <button
                className="text-button danger"
                onClick={async () => {
                  if (
                    confirm('Move this folder, its subfolders and notes to Trash for 30 days? Restore the whole folder from Settings.') &&
                    await write(s => moveToTrash(s, { kind: 'notebook-folder', id: folder }, crypto.randomUUID()))
                  ) {
                    pick('')
                    reset()
                    setFolderMessage('Folder moved to Trash.')
                  }
                }}
              >
                Remove folder
              </button>
            </div>
          )}
          {folderMessage && <p className="hint" role="status">{folderMessage}</p>}
          <small>
            {rows.length} {rows.length === 1 ? 'note' : 'notes'}
          </small>
          <div className="note-list">
            {rows.slice(0, limit).map((n) => (
              <button key={n.id} className="index-row" aria-pressed={note === n} onClick={() => open(n.id)}>
                <span>
                  {n.pinned ? '• ' : ''}
                  {n.title || 'Untitled'}
                  <small>
                    {new Date(n.updated).toLocaleDateString()} ·{' '}
                    {inspect(n.doc).text.slice(0, 48) || 'Empty page'}
                  </small>
                </span>
                {n.favorite && <Star aria-hidden />}
              </button>
            ))}
            {limit < rows.length && (
              <button className="button" onClick={() => show(limit + 50)}>
                More notes
              </button>
            )}
          </div>
        </aside>
        {!note ? (
          <div className="surface empty">
            <NotebookPen />
            <p>
              {trash
                ? 'Trash is empty.'
                : q
                  ? 'No matching notes.'
                  : mode === 'Day notes'
                    ? 'No notes for this date.'
                    : 'Start with a blank page or choose a template.'}
            </p>
          </div>
        ) : trash ? (
          <section className="surface panel">
            <h2>{note.title || 'Untitled'}</h2>
            <p>{inspect(note.doc).text}</p>
            <button
              className="button"
              onClick={() => {
                const entry = owned.get(note.id)
                const operation = entry ? write(s => restoreTrash(s, entry.id)) : change({ trash: false })
                void operation?.then(ok => {
                  if (!ok) return
                  filter('All notes')
                  open(note.id)
                })
              }}
            >
              Restore note
            </button>
            <button
              className="text-button danger"
              onClick={() => {
                if (confirm('Permanently delete this note and its unshared images?'))
                  void write((s) => {
                    const entry = owned.get(note.id)
                    if (entry) permanentlyRemove(s, entry.id)
                    else s.notes = s.notes.filter(n => n.id !== note.id || !n.trash)
                  }).then(ok=>{if(ok)deleteNoteDraft(note.id)})
              }}
            >
              Delete forever
            </button>
          </section>
        ) : (
          <section className="surface panel writing">
            <div className="flow">
              <small className="grow">
                {note.folder ? path(note.folder) : 'Notebook'} · {new Date(note.updated).toLocaleDateString()}
              </small>
              <button
                aria-label="Pin note"
                aria-pressed={note.pinned}
                className="icon-button"
                onClick={() => change({ pinned: !note.pinned })}
              >
                <Pin />
              </button>
              <button
                aria-label="Favorite note"
                aria-pressed={note.favorite}
                className="icon-button"
                onClick={() => change({ favorite: !note.favorite })}
              >
                <Star />
              </button>
              <button
                aria-label="Duplicate note"
                className="icon-button"
                onClick={() =>
                  void add({
                    ...note,
                    id: crypto.randomUUID(),
                    updated: new Date().toISOString(),
                    title: note.title.slice(0, 153) + ' (copy)',
                  })
                }
              >
                <Copy />
              </button>
              <button
                aria-label="Trash note"
                className="icon-button"
                onClick={() => {
                  if (confirm('Move note to Trash for 30 days?')) {
                    void write(s => moveToTrash(s, {kind:'notebook-note', id:note.id}, crypto.randomUUID()))
                      .then(ok => { if (ok) reset() })
                  }
                }}
              >
                <Trash2 />
              </button>
            </div>
            <input
              className="note-title"
              aria-label="Note title"
              placeholder="Untitled"
              maxLength={160}
              value={note.title}
              onChange={(e) => {
                const revision = ++titleRevision.current
                const id = note.id
                setTitleSave({ id, message: 'Saving title…' })
                void change({ title: e.target.value })?.then(ok => {
                  if (revision === titleRevision.current) {
                    setTitleSave({ id, message: ok ? 'Title saved' : 'Title could not be saved' })
                  }
                })
              }}
            />
            {titleSave?.id === note.id && <small className="hint" role="status">{titleSave.message}</small>}
            <details>
              <summary>Tags, folder and links {note.tags && ' · ' + note.tags}</summary>
              <div className="flow">
                <input
                  aria-label="Note tags"
                  placeholder="Tags"
                  maxLength={10000}
                  value={note.tags}
                  onChange={(e) => change({ tags: e.target.value })}
                />
                <select
                  value={note.folder ?? ''}
                  aria-label="Move note"
                  onChange={(e) => {
                    change({ folder: e.target.value || undefined })
                    pick('')
                  }}
                >
                  <option value="">No folder</option>
                  {options}
                </select>
                <select
                  value={note.project ?? ''}
                  aria-label="Link project"
                  onChange={(e) => change({ project: e.target.value || undefined })}
                >
                  <option value="">No project</option>
                  {state.projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
                </select>
                <select
                  value={note.task ?? ''}
                  aria-label="Link task"
                  onChange={(e) => change({ task: e.target.value || undefined })}
                >
                  <option value="">No task</option>
                  {state.tasks.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title}
                    </option>
                  ))}
                </select>
                {note.project && <Link to={'/work?project=' + note.project}>Open project</Link>}
                {task && <Link to={'/tasks?date=' + task.date}>{task.title}</Link>}
              </div>
            </details>
            <div className="flow"><button className={'button '+(!drawingMode?'dark':'')} onClick={()=>setDrawingMode(false)}>Text mode</button><button className={'button '+(drawingMode?'dark':'')} onClick={()=>setDrawingMode(true)}>Drawing mode</button><button className="button" onClick={()=>{if(note.day){void write(s=>{const row=s.notes.find(n=>n.id===note.id);if(row){delete row.day;row.updated=new Date().toISOString()}})}else change({day:selectedDay})}}>{note.day?'Unlink day note':'Make it a day note'}</button>{note.day&&<Link to={'/?date='+note.day}>Day note · {note.day}</Link>}</div>
            {drawingMode?<DrawingPad key={note.id} note={note}/>:<Paper key={note.id} note={note} onSavedCopy={openCopy} />}
          </section>
        )}
      </div>
    </>
  )
}
