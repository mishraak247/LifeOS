import { billDue, type Bill, type Budget, type MoneyEntry } from '../features/money/domain'
import type { Planner } from './schema'

type Occurrence = Pick<Bill, 'start' | 'monthly'> & { due: string }
export type MoneyTrashPayload =
  | { kind: 'money-entry'; entry: MoneyEntry; occurrence?: Occurrence | undefined }
  | { kind: 'money-bill'; bill: Bill }
  | { kind: 'money-budget'; budget: Budget }

export function captureMoney(state: Planner, kind: MoneyTrashPayload['kind'], id: string, now: number): MoneyTrashPayload {
  if (kind === 'money-entry') {
    const entry = state.moneyEntries.find(row => row.id === id)
    if (!entry) throw Error('This transaction is no longer available.')
    let occurrence: Occurrence | undefined
    if (entry.billId || entry.billMonth) {
      const bill = state.moneyBills.find(row => row.id === entry.billId)
      const due = bill && entry.billMonth && billDue(bill, entry.billMonth)
      if (!bill || !due || entry.kind !== 'expense' || bill.currency !== entry.currency)
        throw Error('This payment no longer matches its original bill.')
      occurrence = { start: bill.start, monthly: bill.monthly, due }
    }
    state.moneyEntries = state.moneyEntries.filter(row => row.id !== id)
    return { kind, entry: { ...entry }, ...(occurrence ? { occurrence } : {}) }
  }
  if (kind === 'money-bill') {
    const bill = state.moneyBills.find(row => row.id === id)
    if (!bill) throw Error('This bill is no longer available.')
    if (state.moneyEntries.some(row => row.billId === id) || state.trash.some(row =>
      row.expiresAt > now && row.payload.kind === 'money-entry' && row.payload.entry.billId === id
    )) throw Error('This bill has live or recoverable payment history. End the recurrence instead of deleting it.')
    state.moneyBills = state.moneyBills.filter(row => row.id !== id)
    return { kind, bill: { ...bill } }
  }
  const budget = state.moneyBudgets.find(row => row.id === id)
  if (!budget) throw Error('This budget is no longer available.')
  state.moneyBudgets = state.moneyBudgets.filter(row => row.id !== id)
  return { kind, budget: { ...budget } }
}

export function restoreMoney(state: Planner, payload: MoneyTrashPayload) {
  if (payload.kind === 'money-entry') {
    const { entry, occurrence } = payload
    if (state.moneyEntries.some(row => row.id === entry.id)) throw Error('A transaction already uses this ID.')
    if (entry.billId || entry.billMonth || occurrence) {
      const bill = state.moneyBills.find(row => row.id === entry.billId)
      if (!bill || !entry.billMonth || !occurrence || entry.kind !== 'expense' ||
          bill.currency !== entry.currency || bill.start !== occurrence.start ||
          bill.monthly !== occurrence.monthly || billDue(bill, entry.billMonth) !== occurrence.due)
        throw Error('The original bill or occurrence changed. Nothing was restored.')
      if (state.moneyEntries.some(row => row.billId === entry.billId && row.billMonth === entry.billMonth))
        throw Error('This bill occurrence already has a payment.')
    }
    state.moneyEntries.push({ ...entry })
    return
  }
  if (payload.kind === 'money-bill') {
    if (state.moneyBills.some(row => row.id === payload.bill.id)) throw Error('A bill already uses this ID.')
    state.moneyBills.push({ ...payload.bill })
    return
  }
  const { budget } = payload
  if (state.moneyBudgets.some(row => row.id === budget.id ||
    row.month === budget.month && row.currency === budget.currency && row.category.toLowerCase() === budget.category.toLowerCase()))
    throw Error('A budget already exists for this ID or month, currency and category.')
  state.moneyBudgets.push({ ...budget })
}
