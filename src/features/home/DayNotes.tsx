import { Link } from 'react-router'
import { usePlanner } from '../../app/planner'
import { reminderClock, remindersForDay } from '../productivity/domain'
import { prettyTime } from '../tasks/domain'
import './day-notes.css'

export function DayNotes({ date }: { date: string }) {
  const { state } = usePlanner()
  const notes = state.notes.filter((note) => note.day === date && !note.trash)
  const reminders = remindersForDay(state.reminders, date)

  return (
    <section className="surface panel flow day-notes-card">
      <div className="day-notes-heading">
        <h2>Day notes &amp; reminders</h2>
        <Link className="button" to={'/notebook?date=' + date + '&compose=day-note'}>
          Create a day note
        </Link>
      </div>
      {notes.length === 0 && reminders.length === 0 && (
        <p className="hint">No notes or reminders for this date.</p>
      )}
      {(notes.length > 0 || reminders.length > 0) && (
        <ul className="day-notes-links">
          {notes.map((note) => (
            <li key={'note:' + note.id}>
              <Link to={'/notebook?note=' + note.id + '&date=' + date}>
                {note.title || 'Untitled note'}
              </Link>
            </li>
          ))}
          {reminders.map((reminder) => (
            <li key={'reminder:' + reminder.id}>
              <Link to={'/reminders?date=' + date + '&reminder=' + reminder.id}>
                {prettyTime(reminderClock(reminder), state.settings)} · {reminder.title}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
