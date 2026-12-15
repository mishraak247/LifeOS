import { moveToTrash } from '../db/trash'
import { useState } from 'react'
import { Dialog } from '../components/Dialog'
import { usePlanner } from '../app/planner'
import { colors, frequencies, type Appointment } from '../db/schema'
import { distance, moveEvent, shift } from './modules'
import { parseDay } from '../lib/date'

export function EventEditor({ date, item, close }: { date: string; item?: Appointment; close: () => void }) {
  const { write, error, setError } = usePlanner()
  const [event, set] = useState<Appointment>(
    () =>
      item ?? {
        id: crypto.randomUUID(),
        title: '',
        date,
        end: date,
        time: '',
        finish: '',
        category: 'Personal',
        color: 'Sage',
        location: '',
        description: '',
        repeat: 'none',
        until: '',
        excluded: [],
      },
  )
  const [mode, choose] = useState<'edit' | 'move' | 'delete'>('edit')
  const [target, to] = useState(date)
  function dismiss() {
    setError('')
    close()
  }
  function field(k: keyof Appointment) {
    return {
      value: String(event[k]),
      onChange: (e: { target: { value: string } }) => set({ ...event, [k]: e.target.value }),
    }
  }
  const series = item && item.repeat !== 'none'
  async function save(single = false) {
    if (
      mode === 'edit' &&
      (!parseDay(event.date) ||
        !parseDay(event.end) ||
        event.end < event.date ||
        (event.time && event.end === event.date && event.finish <= event.time))
    ) {
      setError('End must be after start.')
      return
    }
    if (
      await write((d) => {
        const index = d.events.findIndex((e) => e.id === event.id)
        if (mode === 'move') moveEvent(d, event.id, date, target)
        else if (mode === 'delete') {
          if (single) {
            const row=d.events[index]
            if (!row || row.excluded.includes(date)) throw Error('This occurrence is no longer available.')
            row.excluded.push(date)
          } else moveToTrash(d,{kind:'event',id:event.id},crypto.randomUUID())
        } else {
          const updated = { ...event, until: event.repeat === 'none' ? '' : event.until }
          if (
            item &&
            event.excluded.length &&
            (event.date !== item.date || event.repeat !== item.repeat || event.until !== item.until)
          )
            throw Error('This series contains exceptions. Keep its original dates and repeat rule.')
          if (index < 0) d.events.push(updated)
          else d.events[index] = updated
        }
      })
    )
      dismiss()
  }
  return (
    <Dialog
      onDismiss={dismiss}
      title={
        mode === 'delete'
          ? 'Delete event?'
          : mode === 'move'
            ? 'Move occurrence'
            : item
              ? 'Edit event'
              : 'New event'
      }
    >
      {mode === 'delete' ? (
        <>
          <p>Move “{event.title}” to Trash for 30 days?{series && " Removing only this occurrence cannot be undone from Trash."}</p>
          <div className="actions">
            <button className="button" onClick={() => choose('edit')}>
              Cancel
            </button>
            {series && (
              <button className="button" onClick={() => void save(true)}>
                Only this date
              </button>
            )}
            <button className="button dark" onClick={() => void save()}>
              {series ? 'Delete series' : 'Confirm deletion'}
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
          {mode === 'move' ? (
            <label className="wide">
              Move to
              <input required type="date" value={target} onChange={(e) => to(e.target.value)} />
            </label>
          ) : (
            <>
              {series && (
                <span className="wide hint">Editing the whole series. Use Move to change only {date}.</span>
              )}
              <label className="wide">
                Event title
                <input required maxLength={160} {...field('title')} />
              </label>
              <label>
                Start date
                <input
                  type="date"
                  required
                  value={event.date}
                  onChange={(e) => {
                    const value = e.target.value
                    set({
                      ...event,
                      date: value,
                      end:
                        parseDay(value) && parseDay(event.date) && parseDay(event.end)
                          ? shift(value, distance(event.date, event.end))
                          : value,
                    })
                  }}
                />
              </label>
              <label>
                End date
                <input required type="date" min={event.date} {...field('end')} />
              </label>
              <label className="choice wide">
                <input
                  type="checkbox"
                  checked={!event.time && !event.finish}
                  onChange={(e) =>
                    set({
                      ...event,
                      time: e.target.checked ? '' : '09:00',
                      finish: e.target.checked ? '' : '10:00',
                    })
                  }
                />
                All day
              </label>
              {(event.time || event.finish) && (
                <>
                  <label>
                    Start time
                    <input type="time" required {...field('time')} />
                  </label>
                  <label>
                    End time
                    <input type="time" required {...field('finish')} />
                  </label>
                </>
              )}
              <label>
                Category
                <input required maxLength={160} {...field('category')} />
              </label>
              <label>
                Color
                <select {...field('color')}>
                  {colors.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
              <label>
                Repeat
                <select {...field('repeat')}>
                  {frequencies.map((f) => (
                    <option key={f}>{f}</option>
                  ))}
                </select>
              </label>
              {event.repeat !== 'none' && (
                <label>
                  Repeat through
                  <input type="date" min={event.date} {...field('until')} />
                </label>
              )}
              <details className="wide">
                <summary>Location and description</summary>
                <label>
                  Location
                  <input maxLength={5000} {...field('location')} />
                </label>
                <label>
                  Description
                  <textarea maxLength={5000} {...field('description')} />
                </label>
              </details>
            </>
          )}
          <div className="wide actions">
            {item && mode === 'edit' && (
              <>
                <button type="button" className="text-button danger" onClick={() => choose('delete')}>
                  Delete
                </button>
                <button type="button" className="button" onClick={() => choose('move')}>
                  Move
                </button>
              </>
            )}
            <button className="button dark">{mode === 'move' ? 'Confirm move' : 'Save event'}</button>
          </div>
        </form>
      )}
      {error && <p role="alert">{error}</p>}
    </Dialog>
  )
}
