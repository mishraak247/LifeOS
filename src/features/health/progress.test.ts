import { expect, test } from 'vitest'
import { blank, newTask } from '../../db/schema'
import { plannerDays } from '../tasks/domain'
import { progressBreakdown, progressFor } from '../home/day'
import { healthProgressItems } from './progress'

test('counts each task, tracker, supplement and workout once; uses recorded historical targets', () => {
  const state = blank(), date = '2026-12-15'
  state.tasks.push({ ...newTask(date), title: 'Work item', category: 'Work', time: '09:00' })
  state.advancedTrackers.push({
    id: crypto.randomUUID(), title: 'Water', unit: 'glass', target: 8, step: 1, kind: 'Hydration', archived: false,
    logs: [{ date, value: 4, target: 4, unit: 'glass' }],
  })
  state.supplements.push({
    id: crypto.randomUUID(), title: 'Recorded supplement', unit: 'entry', stock: 9, quantity: 1, low: 1,
    days: [2], start: date, time: '', notes: '', archived: false, logs: [{ date, quantity: 1 }],
  })
  state.workoutSessions.push({
    id: crypto.randomUUID(), planId: crypto.randomUUID(), title: 'Session', date, notes: '',
    exercises: [{ id: crypto.randomUUID(), title: 'Exercise', sets: [{ reps: 1, weight: 0, minutes: 0, done: false }] }],
  })
  const plan = plannerDays(state)(new Date(date+'T12:00:00'))
  expect(progressFor(plan)).toEqual({ done: 2, total: 4, percent: 50 })
  expect(progressBreakdown(plan)).toEqual([
    { category:'Work', done:0,total:1 },
    { category:'Trackers',done:1,total:1 },
    { category:'Supplements',done:1,total:1 },
    { category:'Fitness',done:0,total:1 },
  ])
  expect(healthProgressItems(state,'2026-12-16')).toHaveLength(1)
  state.advancedTrackers[0]!.archived = true
  expect(healthProgressItems(state,'2026-12-16')).toHaveLength(0)
  expect(healthProgressItems(state,date)).toHaveLength(3)
})
