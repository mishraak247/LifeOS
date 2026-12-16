import { describe, expect, it } from 'vitest'
import { blank } from '../db/schema'
import { dayKey } from '../lib/date'
import { noticesFor } from './notification-center'

describe('local notification projections', () => {
  it('identifies due and snoozed reminders, unpaid bills and low stock without changing planner records', () => {
    const planner = blank()
    const now = new Date(2026, 3, 30, 12).getTime()
    const date = dayKey(new Date(now))
    planner.reminders = [
      { id:'due', title:'Due', date, time:'10:00', notes:'', snoozedUntil:null, completedAt:null },
      { id:'snoozed', title:'Later', date, time:'10:00', notes:'', snoozedUntil:now + 60000, completedAt:null },
      { id:'done', title:'Done', date, time:'10:00', notes:'', snoozedUntil:null, completedAt:now },
    ]
    planner.moneyBills = [
      { id:'bill', title:'Unpaid', start:'2026-05-02', end:'', monthly:false, currency:'INR', category:'Home', member:'', amount:10 },
    ]
    planner.supplements = [
      { id:'stock', title:'Low stock supplement', unit:'cap', start:date, days:[4], stock:2, low:2, quantity:1, notes:'', time:'', archived:false, logs:[] },
    ]
    const before = structuredClone(planner)
    expect(noticesFor(planner, now).map(n => [n.kind, n.title])).toEqual([
      ['Reminders', 'Due'], ['Supplements', 'Low stock supplement'], ['Bills', 'Unpaid'],
    ])
    expect(planner).toEqual(before)
  })
})
