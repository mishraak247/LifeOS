import { z } from 'zod'
import { parseDay } from '../lib/date'
import { currencies, maxAmount, billDue } from '../features/money/domain'
import type { Planner } from './schema'
const date = z.string().refine(v => !!parseDay(v))
const month = z.string().refine(v => !!parseDay(v + '-01'))
const title = z.string().trim().min(1).max(160)
const category = z.string().trim().min(1).max(40)
const common = { id: z.uuid(), title, amount: z.int().positive().max(maxAmount), currency: z.enum(currencies), category, member: z.string().trim().max(40) }
export const money = {
  moneyEntries: z.array(z.strictObject({ ...common, kind: z.enum(['income', 'expense']), date, billId: z.uuid().optional(), billMonth: month.optional() })).max(20000),
  moneyBills: z.array(z.strictObject({ ...common, start: date, end: z.union([date, z.literal('')]), monthly: z.boolean() }).refine(b => !b.end || (b.monthly && b.end >= b.start))).max(5000),
  moneyBudgets: z.array(z.strictObject({ id: z.uuid(), month, currency: z.enum(currencies), category, amount: common.amount })).max(5000),
}
export function checkMoney(s: Planner) {
  for (const rows of [s.moneyEntries, s.moneyBills, s.moneyBudgets]) if (new Set(rows.map(r => r.id)).size !== rows.length) throw Error('Duplicate money record.')
  const bills = new Map(s.moneyBills.map(b => [b.id, b])), paid = new Set<string>(), budgets = new Set<string>()
  for (const e of s.moneyEntries) {
    if (!e.billId && !e.billMonth) continue
    const bill = e.billId && bills.get(e.billId), key = e.billId + '/' + e.billMonth
    if (!bill || !e.billMonth || e.kind !== 'expense' || bill.currency !== e.currency || !billDue(bill, e.billMonth) || paid.has(key)) throw Error('Invalid or duplicate bill payment.')
    paid.add(key)
  }
  for (const b of s.moneyBudgets) {
    const key = JSON.stringify([b.month, b.currency, b.category.toLowerCase()])
    if (budgets.has(key)) throw Error('Only one budget per category, month and currency.')
    budgets.add(key)
  }
}
