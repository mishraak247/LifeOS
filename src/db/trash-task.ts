import { dayKey, offsetDay, parseDay } from '../lib/date'
import { occurs, type Planner, type Task } from './schema'

export type TaskTrashPayload = { kind: 'task'; task: Task; logs: Planner['logs']; noteIds: string[]; from?: string | undefined }
const copy = (task: Task): Task => ({ ...task, tags: [...task.tags], subs: task.subs.map(s => ({ ...s })) })
const copyLog = (log: Planner['logs'][number]): Planner['logs'][number] => ({ ...log, checked: [...log.checked] })
const end = (t: Task) => t.repeat === 'none' ? t.date : t.until || '9999-12-31'
const series = (t: Task) => t.seriesId ?? t.id
function prior(date: string) {
  const parsed = parseDay(date)
  if (!parsed || dayKey(parsed) !== date) throw Error('Invalid task occurrence date.')
  return dayKey(offsetDay(parsed, -1))
}
function samePrefix(a: Task, b: Task) {
  return (Object.keys({ ...a, ...b }) as (keyof Task)[]).every(key =>
    key === 'order' || (key === 'subs'
      ? a.subs.length === b.subs.length && a.subs.every((s, i) => s.id === b.subs[i]?.id && s.title === b.subs[i]?.title)
      : key === 'tags' ? a.tags.length === b.tags.length && a.tags.every((tag, i) => tag === b.tags[i])
        : a[key] === b[key]))
}
export function captureTask(state: Planner, taskId: string, from?: string): TaskTrashPayload {
  const task = state.tasks.find(t => t.id === taskId)
  if (!task) throw Error('This task no longer exists.')
  if (from !== undefined && (!parseDay(from) || !occurs(task, from))) throw Error('Task no longer occurs on this date.')
  const suffix = from !== undefined && from > task.date ? from : undefined
  const owns = (log: Planner['logs'][number]) => log.taskId === taskId && (!suffix || log.date >= suffix)
  const noteIds = suffix ? [] : state.notes.filter(n => n.task === taskId).map(n => n.id)
  const payload: TaskTrashPayload = { kind: 'task', task: copy(task), logs: state.logs.filter(owns).map(copyLog), noteIds, ...(suffix ? { from: suffix } : {}) }
  if (suffix) task.until = prior(suffix)
  else {
    state.tasks = state.tasks.filter(t => t.id !== taskId)
    for (const note of state.notes) if (note.task === taskId) delete note.task
  }
  state.logs = state.logs.filter(log => !owns(log))
  return payload
}
export function restoreTask(state: Planner, payload: TaskTrashPayload) {
  const { task, from, noteIds, logs } = payload
  const existing = state.tasks.find(t => t.id === task.id)
  if (from !== undefined) {
    if (from <= task.date || !occurs(task, from) || noteIds.length) throw Error('Invalid task suffix in Trash.')
    if (!existing || !samePrefix(existing, { ...task, until: prior(from) }))
      throw Error('The earlier part of this task changed. It cannot be restored safely.')
  } else if (existing) throw Error('A task already uses this ID.')
  if (task.projectId && !state.projects.find(p => p.id === task.projectId)?.columns.includes(task.column ?? 'To do'))
    throw Error('Restore the original project and column before restoring this task.')
  if (state.tasks.some(t => t.id !== task.id && series(t) === series(task) && t.date <= end(task) && task.date <= end(t)))
    throw Error('Another part of this recurring series overlaps the restored dates.')
  const dates = new Set(state.logs.filter(l => l.taskId === task.id).map(l => l.date))
  const subIds = new Set(task.subs.map(s => s.id))
  for (const log of logs) {
    if (log.taskId !== task.id || (from && log.date < from) || !occurs(task, log.date) || dates.has(log.date) ||
        new Set(log.checked).size !== log.checked.length || log.checked.some(id => !subIds.has(id)))
      throw Error('Restoring would conflict with existing task progress.')
    dates.add(log.date)
  }
  const wanted = new Set(noteIds)
  const notes = state.notes.filter(n => wanted.has(n.id))
  if (notes.some(n => n.task && n.task !== task.id)) throw Error('A note was linked to another task after deletion.')
  if (existing) existing.until = task.until
  else state.tasks.push(copy(task))
  state.logs.push(...logs.map(copyLog))
  for (const note of notes) note.task = task.id
}
