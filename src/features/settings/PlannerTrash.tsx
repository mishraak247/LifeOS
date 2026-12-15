import { useEffect, useState } from 'react'
import { usePlanner } from '../../app/planner'
import { permanentlyRemove, restoreTrash, trashTitle } from '../../db/trash'
import { unexpiredTrash } from '../../db/trash-lifecycle'

const labels = { task: 'Task', 'grocery-list': 'Grocery list', 'grocery-item': 'Grocery item' }
export function PlannerTrash() {
  const { state, write } = usePlanner()
  const [, refresh] = useState(0)
  useEffect(() => {
    if (!state.trash.length) return
    const now = Date.now()
    const expiry = Math.min(...state.trash.filter(r => r.expiresAt > now).map(r => r.expiresAt))
    if (!Number.isFinite(expiry)) return
    const timer = window.setTimeout(() => refresh(value => value + 1), Math.min(expiry - now + 5, 60_000))
    return () => window.clearTimeout(timer)
  })
  const rows = unexpiredTrash(state.trash).toSorted((a, b) => b.deletedAt - a.deletedAt)
  return <section aria-label="Recently deleted tasks and groceries">
    <h3>Tasks and groceries</h3>
    <p className="hint">Restore tasks, grocery lists and grocery items within 30 days. Linked records must still be available.</p>
    {rows.length === 0 ? <p>No deleted tasks or groceries.</p> : <ul className="settings-trash-list">
      {rows.map(row => {
        const title = trashTitle(row)
        return <li key={row.id}>
          <span><strong>{title}</strong><br /><small>{labels[row.payload.kind]} · Expires <time dateTime={new Date(row.expiresAt).toISOString()}>{new Date(row.expiresAt).toLocaleDateString(undefined, { dateStyle: 'medium' })}</time></small></span>
          <button className="button" aria-label={'Restore ' + title} onClick={() => void write(s => restoreTrash(s, row.id))}>Restore</button>
          <button className="text-button danger" aria-label={'Permanently delete ' + title} onClick={() => {
            if (confirm('Permanently remove this recovery entry? This cannot be undone.')) void write(s => permanentlyRemove(s, row.id))
          }}>Delete permanently</button>
        </li>
      })}
    </ul>}
  </section>
}
