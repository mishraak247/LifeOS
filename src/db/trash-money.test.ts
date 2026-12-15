import { expect, it } from 'vitest'
import { blank, parseBackup, serialize } from './schema'
import { moveToTrash, restoreTrash } from './trash'
import { retentionMs } from './trash-lifecycle'
import { billDue } from '../features/money/domain'

const id = () => crypto.randomUUID()
function fixture() {
  const state = blank()
  const bill = {
    id: id(), title: 'Monthly service', category: 'Other', amount: 3000, currency: 'INR' as const,
    member: '', start: '2026-01-31', end: '', monthly: true,
  }
  const entry = {
    id: id(), title: bill.title, category: bill.category, currency: bill.currency, member: '',
    amount: 3200, kind: 'expense' as const, date: '2026-03-03', billId: bill.id, billMonth: '2026-02',
  }
  state.moneyBills.push(bill)
  state.moneyEntries.push(entry)
  return { state, bill, entry }
}

it('restores a late payment to its original clamped February occurrence without changing amount or date', () => {
  const { state, bill, entry } = fixture()
  expect(billDue(bill, '2026-02')).toBe('2026-02-28')
  const entryId = id()
  moveToTrash(state, { kind: 'money-entry', id: entry.id }, entryId)
  expect(state.moneyEntries).toHaveLength(0)
  const restored = parseBackup(serialize(state))
  restoreTrash(restored, entryId)
  expect(restored.moneyEntries).toEqual([entry])
  expect(restored.trash).toHaveLength(0)
})

it('blocks duplicate settlement and a changed schedule without changing the Trash entry', () => {
  const { state, bill, entry } = fixture()
  const row = id()
  moveToTrash(state, { kind: 'money-entry', id: entry.id }, row)
  state.moneyEntries.push({ ...entry, id: id(), amount: 1000 })
  expect(() => restoreTrash(state, row)).toThrow(/already has a payment/)
  expect(state.trash).toHaveLength(1)
  state.moneyEntries = []
  bill.start = '2026-01-25'
  expect(() => restoreTrash(state, row)).toThrow(/changed/)
  expect(state.moneyEntries).toHaveLength(0)
  expect(state.trash[0]?.id).toBe(row)
})

it('protects live or recoverable settlements, and permits bill deletion after the latter expires', () => {
  const { state, bill, entry } = fixture()
  const now = Date.now()
  expect(() => moveToTrash(state, {kind:'money-bill',id:bill.id}, id(), now)).toThrow(/payment history/)
  moveToTrash(state, {kind:'money-entry',id:entry.id}, id(), now)
  expect(() => moveToTrash(state, {kind:'money-bill',id:bill.id}, id(), now)).toThrow(/payment history/)
  const billTrash = id()
  moveToTrash(state, {kind:'money-bill',id:bill.id}, billTrash, now + retentionMs)
  expect(state.moneyBills).toHaveLength(0)
  restoreTrash(state, billTrash, now + retentionMs)
  expect(state.moneyBills).toEqual([bill])
})

it('blocks case-insensitive budget collisions and keeps direct expenses exact', () => {
  const state = blank()
  const budget = {id:id(), month:'2026-12',currency:'INR' as const,category:'Groceries',amount:200}
  state.moneyBudgets.push(budget)
  const budgetTrash = id()
  moveToTrash(state,{kind:'money-budget',id:budget.id},budgetTrash)
  state.moneyBudgets.push({...budget,id:id(),category:'gROCERIES'})
  expect(() => restoreTrash(state,budgetTrash)).toThrow(/already exists/)
  const entry = {id:id(),kind:'expense' as const,title:'Tea',date:'2026-12-15',currency:'INR' as const,category:'Other',member:'',amount:150}
  state.moneyEntries.push(entry)
  const entryTrash = id()
  moveToTrash(state,{kind:'money-entry',id:entry.id},entryTrash)
  restoreTrash(state,entryTrash)
  expect(state.moneyEntries).toEqual([entry])
  expect(state.trash[0]?.id).toBe(budgetTrash)
})
