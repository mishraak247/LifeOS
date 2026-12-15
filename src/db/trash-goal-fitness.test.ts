import { expect, it } from 'vitest'
import { blank, parseBackup, serialize, validate } from './schema'
import { captureGoal, captureWorkoutSession, restoreGoal, restoreWorkoutSession } from './trash-goal-fitness'
import { moveToTrash, restoreTrash } from './trash'
import { retentionMs } from './trash-lifecycle'

function examples() {
  const state = blank()
  const date = '2026-12-15'
  const goal = {
    id: crypto.randomUUID(), title: 'Camping plans', description: '', category: '', start: date,
    deadline: '', status: 'Active' as const, taskIds: [crypto.randomUUID()], habitIds: [crypto.randomUUID()],
    milestones: [{ id: crypto.randomUUID(), title: 'Tent packed', date, done: true }],
  }
  const session = {
    id: crypto.randomUUID(), planId: crypto.randomUUID(), title: 'Session', date, notes: 'Independent history',
    exercises: [{ id: crypto.randomUUID(), title: 'Practice', sets: [{ reps: 5, weight: 0, minutes: 0, done: true }] }],
  }
  state.goals.push(goal)
  state.workoutSessions.push(session)
  return { state, goal, session }
}

it('restores independent goal and session snapshots even without historical link targets', () => {
  const { state, goal, session } = examples()
  const g = captureGoal(state, goal.id), w = captureWorkoutSession(state, session.id)
  expect(state.goals).toEqual([])
  expect(state.workoutSessions).toEqual([])
  restoreGoal(state, g)
  restoreWorkoutSession(state, w)
  expect(state.goals).toEqual([goal])
  expect(state.workoutSessions).toEqual([session])
  expect(state.tasks).toEqual([])
  expect(state.habits).toEqual([])
  expect(state.workoutPlans).toEqual([])
  expect(() => validate(state)).not.toThrow()
  g.goal.milestones[0]!.done = false
  w.session.exercises[0]!.sets[0]!.done = false
  expect(state.goals[0]?.milestones[0]?.done).toBe(true)
  expect(state.workoutSessions[0]?.exercises[0]?.sets[0]?.done).toBe(true)
})

it('rejects primary-ID collisions and leaves the current records untouched', () => {
  const { state, goal, session } = examples()
  expect(() => restoreGoal(state, {kind:'goal',goal:{...goal,title:'Older title'}})).toThrow(/ID/)
  expect(() => restoreWorkoutSession(state, {kind:'workout-session',session:{...session,title:'Older title'}})).toThrow(/ID/)
  expect(state.goals).toEqual([goal])
  expect(state.workoutSessions).toEqual([session])
})

it('round trips both kinds in backup and only restores within retention', () => {
  const { state, goal, session } = examples(), now = Date.now()
  const a = crypto.randomUUID(), b = crypto.randomUUID()
  moveToTrash(state,{kind:'goal',id:goal.id},a,now)
  moveToTrash(state,{kind:'workout-session',id:session.id},b,now)
  const encoded = serialize(state)
  const older = JSON.parse(encoded)
  older.version = 15
  expect(() => parseBackup(JSON.stringify(older))).toThrow(/version 16/)
  const imported = parseBackup(encoded)
  expect(imported.trash.map(row=>row.payload.kind)).toEqual(['goal','workout-session'])
  expect(() => restoreTrash(imported,b,now+retentionMs)).toThrow(/expired/)
  expect(imported.trash).toHaveLength(2)
  restoreTrash(imported,a,now+retentionMs-1)
  restoreTrash(imported,b,now+retentionMs-1)
  expect(imported.goals).toEqual([goal])
  expect(imported.workoutSessions).toEqual([session])
  expect(imported.trash).toEqual([])
})
