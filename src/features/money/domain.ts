// Monetary arithmetic uses integer minor units. No currency conversion or network calls.
export const currencies = ['INR', 'USD', 'EUR', 'GBP'] as const
export type Currency = (typeof currencies)[number]
export const maxAmount = 100_000_000_000 // 1 billion major units per record
export type MoneyEntry = { id: string; kind: 'income' | 'expense'; title: string; date: string; amount: number; currency: Currency; category: string; member: string; billId?: string | undefined; billMonth?: string | undefined }
export type Bill = { id: string; title: string; amount: number; currency: Currency; category: string; member: string; start: string; end: string; monthly: boolean }
export type Budget = { id: string; month: string; category: string; currency: Currency; amount: number }
export function minorUnits(value: string): number {
  const match = /^(\d{1,10})(?:\.(\d{1,2}))?$/.exec(value.trim())
  if (!match) throw Error('Enter a positive amount with up to two decimal places.')
  const amount = Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'))
  if (amount <= 0 || amount > maxAmount) throw Error('Amount must be positive and at most 1 billion.')
  return amount
}
export function moneyText(amount: number, currency: Currency) {
  return new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(amount / 100)
}
export function monthDays(month: string) {
  const y = Number(month.slice(0, 4)), m = Number(month.slice(5, 7))
  return m === 2 ? (y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0) ? 29 : 28) : [4, 6, 9, 11].includes(m) ? 30 : 31
}
export function billDue(b: Bill, month: string): string | null {
  if (!b.monthly) return b.start.slice(0, 7) === month ? b.start : null
  const day = Math.min(Number(b.start.slice(8)), monthDays(month))
  const due = month + '-' + String(day).padStart(2, '0')
  return due >= b.start && (!b.end || due <= b.end) ? due : null
}
export function summarize(entries: MoneyEntry[], bills: Bill[], from: string, to: string, currency: Currency) {
  const actual = entries.filter(e => e.currency === currency && e.date >= from && e.date <= to)
  const income = actual.filter(e => e.kind === 'income').reduce((s, e) => s + e.amount, 0)
  const spent = actual.filter(e => e.kind === 'expense').reduce((s, e) => s + e.amount, 0)
  const categories = new Map<string, number>()
  for (const e of actual) if (e.kind === 'expense') categories.set(e.category, (categories.get(e.category) ?? 0) + e.amount)
  const months = [...new Set([from.slice(0, 7), to.slice(0, 7)])] // UI periods are at most one month or one week.
  const payments = new Map(entries.filter(e => e.billId && e.billMonth).map(e => [e.billId + '/' + e.billMonth, e]))
  const due = bills.filter(b => b.currency === currency).flatMap(b => months.flatMap(month => {
    const date = billDue(b, month)
    if (!date || date < from || date > to) return []
    const paid = payments.get(b.id + '/' + month)
    return [{ bill: b, date, month, paid }]
  })).sort((a, b) => a.date.localeCompare(b.date))
  const outstanding = due.filter(x => !x.paid).reduce((s, x) => s + x.bill.amount, 0)
  return { actual, income, spent, balance: income - spent, outstanding, available: income - spent - outstanding, due, categories: [...categories].sort((a, b) => b[1] - a[1]) }
}
