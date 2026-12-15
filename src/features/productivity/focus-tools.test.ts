import { expect, it } from 'vitest'
import { nextFocusMode, noiseSamples, taskFocusTotals } from './focus-tools'
import { finishFocus, startFocus } from './domain'
const id = () => crypto.randomUUID()
function done(mode: 'Focus'|'Short break'|'Long break', started: number, taskId?: string) {
  const run = startFocus(id(), mode, 'Task snapshot', 60, started, taskId)
  finishFocus(run, started + 60000)
  return run
}
it('groups only completed task-linked focus sessions', () => {
  const taskId = id()
  expect(taskFocusTotals([done('Focus',0,taskId),done('Focus',100000,taskId),done('Short break',200000,taskId),startFocus(id(),'Focus','Other',60,300000,taskId)])).toEqual([{id:taskId,title:'Task snapshot',seconds:120,sessions:2}])
})
it('chooses long breaks, short breaks and next focus without mutating history', () => {
  const runs = [done('Focus',0),done('Short break',100000),done('Focus',200000)]
  expect(nextFocusMode(runs,2)).toBe('Long break')
  expect(nextFocusMode(runs,4)).toBe('Short break')
  expect(nextFocusMode([...runs,done('Long break',300000)],2)).toBe('Focus')
  expect(() => nextFocusMode(runs,0)).toThrow()
})
it('generates bounded local sound samples and rejects oversized allocations', () => {
  for(const style of ['White','Soft rain'] as const) expect([...noiseSamples(100,style,()=>.75)].every(n=>Number.isFinite(n)&&Math.abs(n)<=1)).toBe(true)
  expect(()=>noiseSamples(1000001,'White')).toThrow()
})
