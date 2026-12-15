import { goalSchema, type Goal } from './goals'
import { workoutSessionSchema, type WorkoutSession } from './health'
import type { Planner } from './schema'

export type GoalTrashPayload = { kind: 'goal'; goal: Goal }
export type WorkoutSessionTrashPayload = { kind: 'workout-session'; session: WorkoutSession }

export function captureGoal(draft: Planner, id: string): GoalTrashPayload {
  const goal = draft.goals.find(x => x.id === id)
  if (!goal) throw Error('This goal no longer exists.')
  const snapshot = goalSchema.parse(goal)
  draft.goals = draft.goals.filter(x => x.id !== id)
  return { kind: 'goal', goal: snapshot }
}

export function captureWorkoutSession(draft: Planner, id: string): WorkoutSessionTrashPayload {
  const session = draft.workoutSessions.find(x => x.id === id)
  if (!session) throw Error('This workout session no longer exists.')
  const snapshot = workoutSessionSchema.parse(session)
  draft.workoutSessions = draft.workoutSessions.filter(x => x.id !== id)
  return { kind: 'workout-session', session: snapshot }
}

export function restoreGoal(draft: Planner, payload: GoalTrashPayload) {
  const goal = goalSchema.parse(payload.goal)
  if (draft.goals.some(x => x.id === goal.id)) throw Error('A goal already uses this ID.')
  // Task/habit links are optional historical references. Missing targets stay
  // visibly unavailable; no target is created, changed or removed by restore.
  draft.goals.push(goal)
}

export function restoreWorkoutSession(draft: Planner, payload: WorkoutSessionTrashPayload) {
  const session = workoutSessionSchema.parse(payload.session)
  if (draft.workoutSessions.some(x => x.id === session.id)) throw Error('A workout session already uses this ID.')
  // The independently recorded sets remain valid even if the historical plan
  // was archived, changed, or omitted from an imported backup.
  draft.workoutSessions.push(session)
}
