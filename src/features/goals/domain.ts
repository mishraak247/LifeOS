import type { Goal } from '../../db/goals'
export function progress(goal: Pick<Goal, 'milestones' | 'status'>) {
  const total = goal.milestones.length
  const done = goal.milestones.filter(m => m.done).length
  return { total, done, percent: total ? Math.round(done / total * 100) : goal.status === 'Completed' ? 100 : 0 }
}
export function newGoal(start: string): Goal {
  return { id: crypto.randomUUID(), title: '', description: '', category: '', start, deadline: '', status: 'Active', milestones: [], taskIds: [], habitIds: [] }
}
