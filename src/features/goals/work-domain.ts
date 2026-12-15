import type { Planner, Task } from '../../db/schema'
import { parseDay } from '../../lib/date'
export function isWork(state: Pick<Planner,'projects'>, t: Pick<Task,'projectId'|'category'>) {
  return t.projectId ? state.projects.some(p=>p.id===t.projectId&&p.status!=='Archived') : t.category.trim().toLowerCase()==='work'
}
export function canRoll(state: Pick<Planner,'projects'|'tasks'|'logs'>, id: string, target: string) {
  const task=state.tasks.find(t=>t.id===id)
  return !!task && !!parseDay(target) && task.date<target && task.repeat==='none' && !task.seriesId && !state.tasks.some(t=>t.seriesId===id) && isWork(state,task) && !state.logs.some(l=>l.taskId===id&&l.completedAt)
}
// Move canonical one-off records only, including partial subtask progress. No recurrence rewrite or duplication.
export function rollWork(state: Planner, ids: string[], target: string, now=new Date().toISOString()) {
  const unique=[...new Set(ids)]
  if(!unique.length||unique.some(id=>!canRoll(state,id,target)))throw Error('Only unfinished one-time work tasks can be moved forward. Refresh the list and try again.')
  for(const t of state.tasks)if(unique.includes(t.id)){t.date=target;t.updatedAt=now}
  for(const log of state.logs)if(unique.includes(log.taskId))log.date=target
  return unique.length
}
