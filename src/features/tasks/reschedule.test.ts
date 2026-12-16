import { expect, it } from 'vitest'
import { blank, newTask, validate } from '../../db/schema'
import { rescheduleTask } from './reschedule'
import { rowsFor } from './domain'

const from = '2026-12-16', to = '2026-12-15'
it('moves a one-off task backward without changing its ID or partial subtask progress', () => {
  const state = blank(), child = { id: crypto.randomUUID(), title: 'Part of the job' }
  const task = {...newTask(from), title:'Canonical task', subs:[child]}
  state.tasks.push(task)
  state.logs.push({ taskId:task.id,date:from,completedAt:null,checked:[child.id] })
  rescheduleTask(state,task.id,from,to)
  expect(validate(state).tasks).toHaveLength(1)
  expect(rowsFor(state,from)).toHaveLength(0)
  expect(rowsFor(state,to)).toEqual([{task:{...task,date:to}, date:to, completed:false, checked:[child.id]}])
  expect(() => rescheduleTask(state,task.id,from,'2026-12-17')).toThrow('current')
})
it('rejects invalid dates, recurring templates, split occurrences, and completed tasks', () => {
  const state = blank(), task = {...newTask(from), title:'Security report'}
  state.tasks.push(task)
  expect(() => rescheduleTask(state,task.id,from,'2026-13-01')).toThrow()
  task.repeat = 'weekly'
  expect(() => rescheduleTask(state,task.id,from,to)).toThrow()
  task.repeat = 'none'
  const section = {...newTask(from),title:'Derived occurrence',seriesId:task.id}
  state.tasks.push(section)
  expect(() => rescheduleTask(state,task.id,from,to)).toThrow()
  expect(() => rescheduleTask(state,section.id,from,to)).toThrow()
  state.tasks.pop()
  state.logs.push({taskId:task.id,date:from,completedAt:new Date().toISOString(),checked:[]})
  expect(() => rescheduleTask(state,task.id,from,to)).toThrow()
  expect(task.date).toBe(from)
})
