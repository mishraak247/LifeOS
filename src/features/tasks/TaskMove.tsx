import { useState } from 'react'
import { usePlanner } from '../../app/planner'
import { parseDay } from '../../lib/date'
import { rescheduleTask } from './reschedule'
import { dragType } from './task-date-drag'
import type { Row } from './domain'

export function TaskMove({ row }: { row: Row }) {
  const { write } = usePlanner()
  const [date, setDate] = useState(row.date)
  const [saving, setSaving] = useState(false)
  return <details className="task-day-move">
    <summary draggable onDragStart={event => {
      event.dataTransfer.effectAllowed = 'move'
      event.dataTransfer.setData(dragType, JSON.stringify([row.task.id, row.date]))
    }} title="Drag to another day, or choose a date">Move to date</summary>
    <div className="line">
      <input type="date" aria-label={'New date for ' + row.task.title} value={date} onChange={e => setDate(e.target.value)} />
      <button className="button" disabled={saving || date === row.date || !parseDay(date)} onClick={async () => {
        setSaving(true)
        try { await write(d => rescheduleTask(d, row.task.id, row.date, date)) }
        finally { setSaving(false) }
      }}>Move task</button>
    </div>
  </details>
}
