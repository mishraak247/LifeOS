import { useEffect, useState } from 'react'
import { usePlanner } from '../../app/planner'
import { permanentlyRemove, restoreTrash, trashTitle } from '../../db/trash'
import { unexpiredTrash } from '../../db/trash-lifecycle'

const labels = { task: 'Task', 'grocery-list': 'Grocery list', 'grocery-item': 'Grocery item', project: 'Project', 'notebook-note': 'Notebook note', 'notebook-folder': 'Notebook folder', reminder: 'Reminder', event: 'Calendar event', 'event-occurrence': 'Calendar occurrence', 'vision-board': 'Vision Board', 'money-entry': 'Money transaction', 'money-bill': 'Bill', 'money-budget': 'Budget', meal: 'Meal', recipe: 'Recipe', product: 'Product', goal: 'Goal', 'workout-session': 'Workout session', habit:'Habit or routine', tracker:'Tracker', supplement:'Supplement', 'workout-plan':'Workout plan', principle:'Life rule' }
export function PlannerTrash() {
  const { state, write } = usePlanner()
  const [, refresh] = useState(0)
  const [restoreMessage, setRestoreMessage] = useState('')
  useEffect(() => {
    if (!state.trash.length) return
    const now = Date.now()
    const expiry = Math.min(...state.trash.filter(r => r.expiresAt > now).map(r => r.expiresAt))
    if (!Number.isFinite(expiry)) return
    const timer = window.setTimeout(() => refresh(value => value + 1), Math.min(expiry - now + 5, 60_000))
    return () => window.clearTimeout(timer)
  })
  const rows = unexpiredTrash(state.trash).toSorted((a, b) => b.deletedAt - a.deletedAt)
  const basic = rows.filter(row => ['task','grocery-list','grocery-item'].includes(row.payload.kind))
  const linked = rows.filter(row => ['project','notebook-note','notebook-folder'].includes(row.payload.kind))
  const money=rows.filter(row=>row.payload.kind.startsWith('money-'))
  const planning=rows.filter(row=>['meal','recipe','product','goal','workout-session'].includes(row.payload.kind))
  const health=rows.filter(row=>['habit','tracker','supplement','workout-plan','principle'].includes(row.payload.kind))
  const other=rows.filter(row=>!basic.includes(row)&&!linked.includes(row)&&!money.includes(row)&&!planning.includes(row)&&!health.includes(row))
  const render = (entries: typeof rows) => (
    entries.length === 0 ? <p>No entries.</p> : <ul className="settings-trash-list">
      {entries.map(row => {
        const title = trashTitle(row)
        return <li key={row.id}>
          <span><strong>{title}</strong><br /><small>{labels[row.payload.kind]} · Expires <time dateTime={new Date(row.expiresAt).toISOString()}>{new Date(row.expiresAt).toLocaleDateString(undefined, { dateStyle: 'medium' })}</time></small></span>
          <button className="button" aria-label={'Restore ' + title} onClick={() => { setRestoreMessage(''); void write(s => restoreTrash(s, row.id)).then(ok => { if(ok) setRestoreMessage(title + ' restored.') }) }}>Restore</button>
          <button className="text-button danger" aria-label={'Permanently delete ' + title} onClick={() => {
            if (confirm('Permanently remove this recovery entry? This cannot be undone.')) void write(s => permanentlyRemove(s, row.id))
          }}>Delete permanently</button>
        </li>
      })}
    </ul>
  )
  return <>
    <p role="status">{restoreMessage}</p>
    <p className="hint">Recently deleted items can be restored for 30 days. Linked records must still be available.</p>
    <section aria-label="Recently deleted tasks and groceries"><h3>Tasks and groceries</h3>{render(basic)}</section>
    <section aria-label="Recently deleted projects and Notebook records"><h3>Projects and Notebook</h3>{render(linked)}</section>
    <section aria-label="Recently deleted meals, recipes, products, goals and workouts"><h3>Meals, recipes, products, goals and workouts</h3>{render(planning)}</section>
    <section aria-label="Recently deleted health and rules"><h3>Health and Life Rules</h3>{render(health)}</section>
    <section aria-label="Recently deleted Money records"><h3>Money</h3>{render(money)}</section>
    <section aria-label="Recently deleted calendar, reminders and boards"><h3>Calendar, reminders and boards</h3>{render(other)}</section>
  </>
}
