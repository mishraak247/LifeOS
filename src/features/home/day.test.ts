import { describe, expect, it } from 'vitest'
import { offsetDay } from '../../lib/date'
import { countItems, emptyPlan, greeting, progressFor } from './day'
import { sampleWeek } from './sample'

describe('dashboard indicators', () => {
  const done = { title: 'Stretch', completed: true }
  const open = { title: 'Read', completed: false }

  it('never reports success on an empty day or counts schedule entries as work', () => {
    const plan = { ...emptyPlan, events: [{ title: 'Lunch', hour: 12, minute: 0 }] }
    expect(countItems(plan)).toBe(1)
    expect(progressFor(plan)).toEqual({ done: 0, total: 0, percent: null })
  })

  it('combines tasks and routines and rounds to a whole percent', () => {
    expect(progressFor({ ...emptyPlan, tasks: [done, open], care: [open] }))
      .toEqual({ done: 1, total: 3, percent: 33 })
  })

  it('distinguishes none completed from all completed', () => {
    expect(progressFor({ ...emptyPlan, tasks: [open] }).percent).toBe(0)
    expect(progressFor({ ...emptyPlan, care: [done] }).percent).toBe(100)
  })

  it('requires opt-in and limits the sample to seven local dates', () => {
    const start = new Date(2026, 11, 30, 23, 30)
    expect(sampleWeek(null)(start)).toBe(emptyPlan)
    const lookup = sampleWeek(start)
    expect(progressFor(lookup(start)).percent).toBe(50)
    expect(lookup(offsetDay(start, 6)).tasks).toHaveLength(1)
    expect(lookup(offsetDay(start, 7))).toBe(emptyPlan)
    expect(lookup(offsetDay(start, -1))).toBe(emptyPlan)
  })

  it('switches greeting at noon and six', () => {
    expect([11, 12, 17, 18].map(greeting)).toEqual([
      'Good morning', 'Good afternoon', 'Good afternoon', 'Good evening',
    ])
  })
})
