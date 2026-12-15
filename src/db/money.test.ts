import 'fake-indexeddb/auto'
import { it, expect } from 'vitest'
import Dexie from 'dexie'
import { blank, parseBackup, serialize, validate, newTask } from './schema'
import { PlannerDB } from './repository'
import { planMerge } from '../features/settings/merge'
const id = () => crypto.randomUUID()
function example() {
  const s = blank()
  const bill = { id: id(), title: 'Rent', currency: 'INR' as const, amount: 10000, category: 'Housing', member: 'Shared', start: '2026-12-01', end: '', monthly: true }
  s.moneyBills.push(bill)
  s.moneyEntries.push({ id: id(), kind: 'expense', title: bill.title, currency: bill.currency, amount: bill.amount, category: bill.category, member: bill.member, date: bill.start, billId: bill.id, billMonth: '2026-12' })
  s.moneyBudgets.push({ id: id(), currency: 'INR', category: 'Housing', month: '2026-12', amount: 15000 })
  return s
}
it('round trips money in v4 backups and accepts older v3 without money', () => {
  const s = example()
  expect(parseBackup(serialize(s))).toEqual(s)
  const old = JSON.parse(serialize(blank()))
  old.version = 3;delete old.planner.trash
  delete old.planner.moneyEntries; delete old.planner.moneyBills; delete old.planner.moneyBudgets
  expect(parseBackup(JSON.stringify(old))).toEqual(blank())
})
it('rejects duplicate settlements, orphaned bills, duplicate budgets and fractional amounts', () => {
  const s = example(), entry = s.moneyEntries[0]!, budget = s.moneyBudgets[0]!
  expect(() => validate({ ...s, moneyEntries: [entry, {...entry,id:id()}] })).toThrow()
  expect(() => validate({ ...s, moneyBills: [] })).toThrow()
  expect(() => validate({ ...s, moneyBudgets: [budget, {...budget,id:id(),category:'housing'}] })).toThrow()
  expect(() => validate({ ...s, moneyEntries: [{ ...entry, amount: 1.5 }] })).toThrow()
})
it('adds financial tables to v4 without losing existing tasks and revision, then persists money', async () => {
  const name = id(), old = new Dexie(name)
  old.version(4).stores({ tasks:'id,date,order,category,projectId', settings:'id', logs:'[taskId+date],taskId,date', products:'id', events:'id,date,end', projects:'id,deadline', habits:'id', checks:'[habitId+date],date', lists:'id,date', items:'id,listId', recipes:'id', meals:'id,date', notes:'id,folder,updated', folders:'id,parent', assets:'id' })
  const task = { ...newTask('2026-12-01'), title:'Retained task' }
  await old.table('tasks').put(task)
  await old.table('settings').put({ id:'local', revision:8, value:blank().settings })
  old.close()
  const db = new PlannerDB(name)
  const loaded = await db.load()
  expect(loaded.tasks).toEqual([task]); expect(loaded.moneyEntries).toEqual([])
  expect(await db.table('settings').get('local')).toMatchObject({revision:8})
  const money = example()
  await db.save({ ...loaded, moneyEntries:money.moneyEntries, moneyBills:money.moneyBills, moneyBudgets:money.moneyBudgets })
  db.close()
  const reopened = new PlannerDB(name)
  expect((await reopened.load()).moneyEntries).toEqual(money.moneyEntries)
  await reopened.delete()
})
it('merges all finance dependencies as one section without duplicating existing records', async () => {
  const incoming = example(), result = await planMerge(blank(), incoming, [8])
  expect(result.added).toBe(3)
  expect((await planMerge(result.next,incoming,[8])).skipped).toBe(3)
})
