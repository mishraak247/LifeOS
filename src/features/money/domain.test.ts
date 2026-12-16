import { describe, expect, it } from 'vitest'
import { billDue, minorUnits, summarize, type Bill, type MoneyEntry } from './domain'
const bill: Bill = { id: 'rent', title: 'Rent', amount: 350000, currency: 'INR', category: 'Rent', member: 'Shared', start: '2026-01-31', end: '', monthly: true }
const income: MoneyEntry = { id: 'income', kind: 'income', title: 'Salary', amount: 1000000, currency: 'INR', category: 'Income', member: 'Me', date: '2026-02-01' }
const payment: MoneyEntry = { id: 'payment', kind: 'expense', title: 'Rent', amount: 350000, currency: 'INR', category: 'Rent', member: 'Shared', date: '2026-02-28', billId: bill.id, billMonth: '2026-02' }
describe('money arithmetic', () => {
  it('converts decimal inputs exactly and rejects invalid or excessive amounts', () => {
    expect(minorUnits('0.29')).toBe(29)
    expect(minorUnits('10.1')).toBe(1010)
    for (const value of ['0', '-1', '1.001', '1e3', 'Infinity', '1000000000.01']) expect(() => minorUnits(value)).toThrow()
  })
  it('clamps end-of-month bills and respects start, end and one-off dates', () => {
    expect(billDue(bill, '2026-02')).toBe('2026-02-28')
    expect(billDue({ ...bill, start: '2024-01-31' }, '2024-02')).toBe('2024-02-29')
    expect(billDue(bill, '2025-12')).toBeNull()
    expect(billDue({ ...bill, end: '2026-02-27' }, '2026-02')).toBeNull()
    expect(billDue({ ...bill, monthly: false }, '2026-02')).toBeNull()
  })
  it('counts a commitment only until paid and excludes other currencies', () => {
    const before = summarize([income], [bill], '2026-02-01', '2026-02-28', 'INR')
    expect(before).toMatchObject({ income: 1000000, spent: 0, outstanding: 350000, balance: 1000000, available: 650000 })
    const after = summarize([income, payment, { ...income, currency: 'USD' }], [bill], '2026-02-01', '2026-02-28', 'INR')
    expect(after).toMatchObject({ income: 1000000, spent: 350000, outstanding: 0, balance: 650000, available: 650000 })
  })
  it('shows actual payment in its actual date period without reserving a settled bill twice', () => {
    const early = { ...payment, date: '2026-01-31' }
    expect(summarize([income, early], [bill], '2026-02-01', '2026-02-28', 'INR')).toMatchObject({ spent: 0, outstanding: 0 })
    expect(summarize([early], [bill], '2026-01-31', '2026-02-06', 'INR').spent).toBe(350000)
  })
  it('handles a week spanning two months', () => {
    const due = summarize([], [bill, { ...bill, id: 'first', start: '2026-02-01' }], '2026-01-29', '2026-02-04', 'INR').due
    expect(due.map(r => r.date)).toEqual(['2026-01-31', '2026-02-01'])
  })
})

describe('money reference reporting', () => {
  it('buckets actual amounts by a clipped calendar week and preserves currency', async () => {
    const { comparisonBands } = await import('./domain')
    const rows = comparisonBands([income, payment, { ...income, currency: 'USD' }], '2026-02-01', '2026-02-28', 'INR', 'week', 1)
    expect(rows[0]).toEqual({ from: '2026-02-01', to: '2026-02-01', income: income.amount, spending: 0 })
    expect(rows.at(-1)).toEqual({ from: '2026-02-23', to: '2026-02-28', income: 0, spending: payment.amount })
  })
  it('distinguishes due and paid states and only allows ends preserving the original occurrence', async () => {
    const { dueStatus, paymentKeepsOccurrence } = await import('./domain')
    expect(dueStatus('2026-02-08','2026-02-01',false)).toBe('Due soon')
    expect(dueStatus('2026-01-31','2026-02-01',false)).toBe('Overdue')
    expect(dueStatus('2026-01-31','2026-02-01',true)).toBe('Paid')
    expect(paymentKeepsOccurrence(bill,{...bill,end:'2026-02-27'},'2026-02')).toBe(false)
    expect(paymentKeepsOccurrence(bill,{...bill,end:'2026-02-28'},'2026-02')).toBe(true)
    expect(paymentKeepsOccurrence(bill,{...bill,currency:'USD'},'2026-02')).toBe(false)
  })
})
