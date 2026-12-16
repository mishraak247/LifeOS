import type { Planner, Task } from '../../db/schema'
import { parseDay } from '../../lib/date'

export function canRescheduleTask(state: Pick<Planner, 'tasks' | 'logs'>, task: Task) {
  return task.repeat === 'none' && !task.seriesId &&
    !state.tasks.some(t => t.seriesId === task.id) &&
    !state.logs.some(l => l.taskId === task.id && l.completedAt)
}

export function rescheduleTask(state: Planner, id: string, from: string, to: string) {
  const task = state.tasks.find(t => t.id === id)
  if (!task || task.date !== from || !parseDay(to) || !canRescheduleTask(state, task)) {
    throw Error('Only current, unfinished one-time tasks can be moved. Refresh and try again.')
  }
  if (from === to) return
  task.date = to
  task.updatedAt = new Date().toISOString()
  for (const log of state.logs) if (log.taskId === id) log.date = to
}
