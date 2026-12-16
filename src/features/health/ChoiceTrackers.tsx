import { ArchiveTrashButton } from '../../components/ArchiveTrashButton'
import { useState } from 'react'
import { usePlanner } from '../../app/planner'
import { Dialog } from '../../components/Dialog'
import { choiceTrackerSchema, type ChoiceTracker } from '../../db/health'
import { dayKey, formatDate, weekOf } from '../../lib/date'

export function ChoiceTrackers({ selected, archived }: { selected: Date; archived: boolean }) {
  const { state, write, error } = usePlanner()
  const [editing, edit] = useState<ChoiceTracker | null>(null)
  const [formError, setFormError] = useState('')
  const [saved, setSaved] = useState('')
  const date = dayKey(selected)
  const first = { Monday: 1, Sunday: 0, Saturday: 6 }[state.settings.weekStart]
  const rows = state.advancedTrackers.filter((tracker): tracker is ChoiceTracker =>
    tracker.kind === 'Choice' && tracker.archived === archived
  )
  function open(tracker: ChoiceTracker) {
    setFormError('')
    edit(tracker)
  }
  function update(id: string, action: (tracker: ChoiceTracker) => void) {
    return write(draft => {
      const current = draft.advancedTrackers.find(row => row.id === id)
      if (!current || current.kind !== 'Choice') throw Error('This tracker no longer exists.')
      action(current)
    })
  }
  function record(t: ChoiceTracker, selection?: string) {
    setSaved('')
    void update(t.id, current => {
      if (current.archived || (selection !== undefined && !current.options.includes(selection))) throw Error('Review this tracker’s current choices before saving.')
      current.logs = current.logs.filter(row => row.date !== date)
      if (selection !== undefined) current.logs.push({ date, selection })
    }).then(ok => { if (ok) setSaved(selection === undefined ? 'Daily choice cleared.' : 'Daily choice saved.') })
  }

  return (
    <section aria-labelledby="choice-tracker-title" className="health-module">
      <div className="page-title">
        <div><h2 id="choice-tracker-title">Choice trackers</h2><p className="hint">Record one option per day, without a score or target.</p></div>
        {!archived && <button className="button" onClick={() => open({
          id: crypto.randomUUID(), title: '', kind: 'Choice', options: [''], logs: [], archived: false,
        })}>+ New choice tracker</button>}
      </div>
      {!archived && <div className="surface panel health-preset-group" role="group" aria-label="Choice tracker presets">
        <p>Start with an editable preset</p>
        <div className="actions">
          <button className="button" onClick={() => open({ id: crypto.randomUUID(), title: 'Mood', kind: 'Choice', options: ['Heavy', 'Low', 'Okay', 'Good', 'Great'], logs: [], archived: false })}>Mood</button>
          <button className="button" onClick={() => open({ id: crypto.randomUUID(), title: 'Energy', kind: 'Choice', options: ['1', '2', '3', '4', '5'], logs: [], archived: false })}>Energy</button>
        </div>
      </div>}
      <p className="sr-only" role="status">{saved}</p>
      <div className="health-grid">
        {rows.map(tracker => {
          const log = tracker.logs.find(row => row.date === date)
          return <article key={tracker.id} aria-label={tracker.title} className="surface panel health-card">
            <div className="line"><h3>{tracker.title}</h3><button className="text-button" onClick={() => open(tracker)}>Edit choices</button></div>
            <p>{log ? 'Recorded: ' + log.selection : 'No choice recorded for this day.'}</p>
            {!archived && <div className="flow" role="group" aria-label={tracker.title + ' choices'}>
              {tracker.options.map(option => <button key={option} className="button"
                aria-pressed={log?.selection === option} onClick={() => record(tracker, option)}>{option}</button>)}
              {log && <button className="text-button" onClick={() => record(tracker)}>Clear this day</button>}
            </div>}
            <div className="health-week" aria-label="Recorded choices this week">
              {weekOf(selected, first).map(day => <div key={dayKey(day)}>
                <small>{formatDate(day, { weekday: 'short' })}</small>
                <strong>{tracker.logs.find(row => row.date === dayKey(day))?.selection ?? '–'}</strong>
              </div>)}
            </div>
            <button className="text-button" onClick={() => void update(tracker.id, current => { current.archived = !current.archived })}>
              {archived ? 'Restore choice tracker' : 'Archive choice tracker'}
            </button>
            {archived&&<ArchiveTrashButton kind="tracker" id={tracker.id} title={tracker.title}/>}
          </article>
        })}
      </div>
      {editing && <Dialog title="Choice tracker" onDismiss={() => edit(null)}>
        <form className="editor" onSubmit={async event => {
          event.preventDefault()
          const values = new FormData(event.currentTarget)
          const options = String(values.get('options') ?? '').split(/\r?\n/).map(v => v.trim()).filter(Boolean)
          const result = choiceTrackerSchema.safeParse({ ...editing, options, title: values.get('name') })
          if (!result.success) {
            setFormError('Enter a name and two to ten different choices, up to 40 characters each.')
            return
          }
          setFormError('')
          if (await write(draft => {
            const current = draft.advancedTrackers.find(row => row.id === editing.id)
            if (!current) draft.advancedTrackers.push(result.data)
            else if (current.kind === 'Choice') { current.title = result.data.title; current.options = result.data.options }
            else throw Error('This tracker changed. Close the editor and try again.')
          })) edit(null)
        }}>
          <label className="wide">Name<input name="name" required maxLength={160} defaultValue={editing.title} /></label>
          <label className="wide">Choices, one per line<textarea name="options" required maxLength={520}
            defaultValue={editing.options.join('\n')} placeholder={'Low\nMedium\nHigh'} /></label>
          <p className="hint wide">Changing the options won’t change previously recorded choices.</p>
          <button className="button dark wide">Save choice tracker</button>
          {(formError || error) && <p className="wide" role="alert">{formError || error}</p>}
        </form>
      </Dialog>}
    </section>
  )
}
