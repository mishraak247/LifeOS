import { QuickExpense } from './QuickExpense'
import { useState } from 'react'
import { usePlanner } from '../../app/planner'
import { Dialog } from '../../components/Dialog'
import { dayKey, offsetDay, weekOf, parseDay, supportedDate, formatDate } from '../../lib/date'
import { billDue, currencies, minorUnits, moneyText, monthDays, summarize, type Currency, type MoneyEntry, type Bill, type Budget } from './domain'

type Kind = 'income' | 'expense' | 'bill' | 'budget'
type Draft = { id: string; kind: Kind; title: string; amount: string; category: string; member: string; date: string; end: string; monthly: boolean; currency: Currency }
const palette = ['#72977d', '#c58a62', '#8f89b8', '#7198b2', '#bf9a57', '#b7858a']
export function Money({ selected }: { selected: Date }) {
  const { state, write, setError, error } = usePlanner()
  const [day, setDay] = useState(() => dayKey(selected))
  const [mode, setMode] = useState<'Month' | 'Week'>('Month')
  const [currency, setCurrency] = useState<Currency>('INR')
  const [draft, setDraft] = useState<Draft | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [remove, setRemove] = useState<{ kind: Kind; id: string; title: string } | null>(null)
  const [payment, setPayment] = useState<{ bill: Bill; month: string; date: string } | null>(null)
  const [paymentDate, setPaymentDate] = useState('')
  const [paymentAmount, setPaymentAmount] = useState('')
  const [search, setSearch] = useState('')
  const month = day.slice(0, 7), current = parseDay(day)!
  const week = weekOf(current, state.settings.weekStart === 'Sunday' ? 0 : state.settings.weekStart === 'Saturday' ? 6 : 1)
  const from = mode === 'Month' ? month + '-01' : supportedDate(week[0]!) ? dayKey(week[0]!) : '0001-01-01'
  const to = mode === 'Month' ? month + '-' + monthDays(month) : supportedDate(week[6]!) ? dayKey(week[6]!) : '9999-12-31'
  const totals = summarize(state.moneyEntries, state.moneyBills, from, to, currency)
  const monthly = summarize(state.moneyEntries, state.moneyBills, month + '-01', month + '-' + monthDays(month), currency)
  const fmt = (n: number) => moneyText(n, currency)
  const incomeBy = new Map<string, number>()
  for (const e of totals.actual) if (e.kind === 'income') incomeBy.set(e.member || e.title, (incomeBy.get(e.member || e.title) ?? 0) + e.amount)
  const expenseBy = new Map<string, number>()
  for (const e of totals.actual) if (e.kind === 'expense') expenseBy.set(e.member || 'Unassigned', (expenseBy.get(e.member || 'Unassigned') ?? 0) + e.amount)
  const budgets = state.moneyBudgets.filter(b => b.month === month && b.currency === currency)
  const chart = Array.from({ length: Math.ceil(monthDays(month) / 7) }, (_, i) => ({ label: `${i * 7 + 1}–${Math.min(i * 7 + 7, monthDays(month))}`, amount: monthly.actual.filter(e => e.kind === 'expense' && Math.floor((Number(e.date.slice(8)) - 1) / 7) === i).reduce((n, e) => n + e.amount, 0) }))
  function move(delta: number) {
    const next = mode === 'Week' ? offsetDay(current, delta * 7) : new Date(current)
    if (mode === 'Month') { next.setDate(1); next.setMonth(next.getMonth() + delta) }
    if (supportedDate(next)) setDay(dayKey(next))
  }
  function start(kind: Kind) { setMessage(''); setError(''); setDraft({ id: crypto.randomUUID(), kind, title: '', amount: '', category: kind === 'income' ? 'Income' : 'Other', member: '', date: kind === 'budget' ? month + '-01' : day, end: '', monthly: kind === 'bill', currency }) }
  function editEntry(e: MoneyEntry) { setDraft({ ...e, amount: (e.amount / 100).toFixed(2), end: '', monthly: false }) }
  function editBill(b: Bill) { setDraft({ ...b, kind: 'bill', date: b.start, amount: (b.amount / 100).toFixed(2) }) }
  function editBudget(b: Budget) { setDraft({ ...b, kind: 'budget', title: '', member: '', date: b.month + '-01', amount: (b.amount / 100).toFixed(2), end: '', monthly: false }) }
  async function save() {
    if (!draft || busy) return
    setBusy(true); setMessage('')
    try {
      const amount = minorUnits(draft.amount), { id, kind, title, category, member, date, currency: unit, monthly: repeat, end } = draft
      if (!parseDay(date)) throw Error('Choose a valid date.')
      const success = await write(s => {
        if (kind === 'bill') {
          const row: Bill = { id, title: title.trim(), category: category.trim(), member: member.trim(), start: date, end: repeat ? end : '', monthly: repeat, currency: unit, amount }
          // Existing payments remain immutable snapshots. Changing the schedule of a paid bill would hide earlier occurrences.
          const old = s.moneyBills.find(b => b.id === id)
          if (old && s.moneyEntries.some(e => e.billId === id) && (old.start !== row.start || old.monthly !== row.monthly || old.currency !== row.currency)) throw Error('A bill with payments cannot change its start, recurrence or currency. End the old bill and create a new one.')
          s.moneyBills = [...s.moneyBills.filter(b => b.id !== id), row]
        } else if (kind === 'budget') {
          const row: Budget = { id, month: date.slice(0, 7), category: category.trim(), currency: unit, amount }
          s.moneyBudgets = [...s.moneyBudgets.filter(b => b.id !== id), row]
        } else {
          const row: MoneyEntry = { id, kind, title: title.trim(), category: category.trim(), member: member.trim(), date, currency: unit, amount }
          if (s.moneyEntries.some(e => e.id === id && e.billId)) throw Error('Use the bill payment controls to change a linked payment.')
          s.moneyEntries = [...s.moneyEntries.filter(e => e.id !== id), row]
        }
      })
      if (success) { setCurrency(unit); setDay(date); setDraft(null); setMessage('Saved locally.') }
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not save money record.') }
    finally { setBusy(false) }
  }
  async function pay() {
    if (!payment || busy) return
    setBusy(true)
    try {
      const amount = minorUnits(paymentAmount)
      if (!parseDay(paymentDate)) throw Error('Choose a valid payment date.')
      const ok = await write(s => {
        const b = s.moneyBills.find(x => x.id === payment.bill.id)
        if (!b || billDue(b, payment.month) !== payment.date || s.moneyEntries.some(e => e.billId === b.id && e.billMonth === payment.month)) throw Error('Bill changed or is already paid.')
        s.moneyEntries.push({ id: crypto.randomUUID(), kind: 'expense', title: b.title, date: paymentDate, amount, currency: b.currency, category: b.category, member: b.member, billId: b.id, billMonth: payment.month })
      })
      if (ok) { setPayment(null); setMessage('Payment recorded once in actual spending.') }
    } catch (e) { setError(e instanceof Error ? e.message : 'Payment failed.') }
    finally { setBusy(false) }
  }
  async function deleteRecord() {
    if (!remove || busy) return
    setBusy(true)
    try {
      const ok = await write(s => {
        if (remove.kind === 'bill') {
          if (s.moneyEntries.some(e => e.billId === remove.id)) throw Error('This bill has payment history. End the recurrence instead of deleting it.')
          s.moneyBills = s.moneyBills.filter(b => b.id !== remove.id)
        } else if (remove.kind === 'budget') s.moneyBudgets = s.moneyBudgets.filter(b => b.id !== remove.id)
        else s.moneyEntries = s.moneyEntries.filter(e => e.id !== remove.id)
      })
      if (ok) { setRemove(null); setMessage('Record deleted.') }
    } finally { setBusy(false) }
  }
  const records = totals.actual.filter(e => `${e.title} ${e.category} ${e.member}`.toLowerCase().includes(search.toLowerCase())).sort((a,b) => b.date.localeCompare(a.date))
  return <div className="money-page">
    <div className="bar money-heading"><h1>Money</h1><div className="money-controls"><button className="button" onClick={() => start('income')}>+ Income</button><button className="button dark" onClick={() => start('expense')}>+ Expense</button></div></div>
    <div className="bar money-period"><div className="checks">{(['Month','Week'] as const).map(m => <button key={m} className="button" aria-pressed={mode === m} onClick={() => setMode(m)}>{m}</button>)}</div><button className="icon-button" aria-label="Previous period" onClick={() => move(-1)}>‹</button><h2>{mode === 'Month' ? formatDate(current, { month: 'long', year: 'numeric' }) : `${from} – ${to}`}</h2><button className="icon-button" aria-label="Next period" onClick={() => move(1)}>›</button><button className="button" onClick={() => setDay(dayKey(new Date()))}>Today</button><label className="money-unit">Currency <select value={currency} onChange={e => setCurrency(e.target.value as Currency)}>{currencies.map(c => <option key={c}>{c}</option>)}</select></label></div>
    <section className="surface panel money-hero"><div><small>Left after outstanding bills</small><strong className="money-total">{fmt(totals.available)}</strong><p className="hint">Period income minus actual spending and unpaid bills</p></div><div><div className="money-metrics">{[['Income', totals.income], ['Actual spending', totals.spent], ['Unpaid bills', totals.outstanding], ['Period net cash flow', totals.balance]].map(([name,n]) => <div key={name}><small>{name}</small><b>{fmt(Number(n))}</b></div>)}</div><div className="money-stack" aria-label="Spending and commitments"><span style={{flex: totals.spent || 0, background: palette[0]}}/><span style={{flex: totals.outstanding || 0, background: palette[1]}}/><span style={{flex: Math.max(0, totals.available) || 0, background: 'var(--wash)'}}/></div><p className="hint">Actual spending · unpaid commitments · positive remainder. No opening balances or currency conversion.</p></div></section>
    <p className="hint" role="status">{message}</p>
    <div className="money-grid">
      <div className="money-side">
      <QuickExpense day={day} currency={currency} onSaved={(date, unit) => { setDay(date); setCurrency(unit) }} />
      <section className="surface panel money-panel"><div className="money-section"><h2>Transactions</h2><small>{totals.actual.length}</small></div><input type="search" aria-label="Search transactions" placeholder="Search spending or income" value={search} onChange={e => setSearch(e.target.value)}/>{!records.length && <p className="hint">No matching transactions for this period.</p>}{records.map(e => <div className="money-row" key={e.id}><div><b>{e.title}</b><small>{e.date} · {e.category}{e.member ? ' · ' + e.member : ''}{e.billId ? ' · Bill payment' : ''}</small><div className="money-actions">{!e.billId && <button className="text-button" onClick={() => editEntry(e)}>Edit</button>}<button className="text-button danger" onClick={() => setRemove({ kind: e.kind, id: e.id, title: e.title })}>{e.billId ? 'Undo payment' : 'Delete'}</button></div></div><b className={e.kind === 'income' ? 'money-income' : ''}>{e.kind === 'income' ? '+' : '−'}{fmt(e.amount)}</b></div>)}</section>
      </div>
      <section className="surface panel money-panel"><div className="money-section"><h2>Bills</h2><button className="button" onClick={() => start('bill')}>+ Bill</button></div><small>{totals.due.filter(x => !!x.paid).length}/{totals.due.length} due bills paid</small>{!totals.due.length && <p className="hint">No bills due in this period.</p>}{totals.due.map(x => <div className="money-row" key={x.bill.id + x.month}><div><b>{x.bill.title}</b><small>{x.date} · {x.bill.category}{x.bill.member ? ' · ' + x.bill.member : ''}</small><div className="money-actions">{x.paid ? <><small>Paid {x.paid.date}</small><button className="text-button danger" onClick={() => setRemove({ kind: 'expense', id: x.paid!.id, title: x.bill.title + ' payment' })}>Undo payment</button></> : <button className="text-button" onClick={() => { setPayment(x); setPaymentDate(dayKey(new Date())); setPaymentAmount((x.bill.amount / 100).toFixed(2)) }}>Mark paid</button>}<button className="text-button" onClick={() => editBill(x.bill)}>Edit</button></div></div><b>{fmt(x.paid?.amount ?? x.bill.amount)}</b></div>)}<details><summary>Manage all bill schedules</summary>{state.moneyBills.filter(b => b.currency === currency).map(b => <div className="money-row" key={b.id}><div><b>{b.title}</b><small>{b.monthly ? 'Monthly' : 'Once'} · {b.start}{b.end ? ' to ' + b.end : ''}</small><button className="text-button" onClick={() => editBill(b)}>Edit</button> <button className="text-button danger" onClick={() => setRemove({ kind: 'bill', id: b.id, title: b.title })}>Delete</button></div><b>{fmt(b.amount)}</b></div>)}</details></section>
      <div className="money-side"><section className="surface panel money-panel"><h2>Where it went</h2>{!totals.categories.length && <p className="hint">Spending categories will appear here.</p>}{totals.categories.map(([name, amount], i) => <div key={name} className="money-category"><div><span>{name}</span><b>{fmt(amount)}</b></div><div className="money-track"><span style={{width: `${amount / totals.spent * 100}%`, background: palette[i % palette.length]}}/></div><small>{Math.round(amount / totals.spent * 100)}% of spending</small></div>)}</section><section className="surface panel money-panel"><h2>Income sources & members</h2>{![...incomeBy].length && <p className="hint">No recorded income.</p>}{[...incomeBy].map(([name, n]) => <div className="money-section" key={name}><span>{name}</span><b>{fmt(n)}</b></div>)}<h2>Spending by member</h2>{![...expenseBy].length && <p className="hint">No recorded expenses.</p>}{[...expenseBy].map(([name, n]) => <div className="money-section" key={name}><span>{name}</span><b>{fmt(n)}</b></div>)}<p className="hint">Member names are local labels, not shared accounts. Use “Shared” for household spending.</p></section><section className="surface panel money-panel"><h2>Monthly spending by date band</h2><div className="money-chart">{chart.map(x => <div key={x.label}><small>{fmt(x.amount)}</small><div className="money-column"><span style={{height: `${x.amount / Math.max(1, ...chart.map(c => c.amount)) * 100}%`}}/></div><small>{x.label}</small></div>)}</div></section></div>
    </div>
    <section className="surface panel money-panel"><div className="money-section"><h2>Monthly budgets · {month}</h2><button className="button" onClick={() => start('budget')}>+ Budget</button></div><div className="money-budget-grid">{budgets.map(b => { const used = monthly.categories.filter(([n]) => n.toLowerCase() === b.category.toLowerCase()).reduce((s, [,n]) => s+n, 0); return <div className="money-category" key={b.id}><div><b>{b.category}</b><span>{fmt(used)} / {fmt(b.amount)}</span></div><div className="money-track"><span style={{width: `${Math.min(100, used / b.amount * 100)}%`, background: used > b.amount ? '#bc775e' : palette[0]}}/></div><small>{used > b.amount ? `${fmt(used-b.amount)} over budget` : `${fmt(b.amount-used)} remaining`}</small><div className="money-actions"><button className="text-button" onClick={() => editBudget(b)}>Edit</button><button className="text-button danger" onClick={() => setRemove({kind:'budget',id:b.id,title:b.category})}>Delete</button></div></div> })}</div>{!budgets.length && <p className="hint">Set category limits for the selected month.</p>}</section>
    {draft && <Dialog title={`${draft.kind === 'budget' ? 'Budget' : draft.kind === 'bill' ? 'Bill' : draft.kind === 'income' ? 'Income' : 'Expense'} details`} onDismiss={() => { if (!busy) { setDraft(null); setError('') } }}><form className="editor" onSubmit={e => { e.preventDefault(); void save() }}>{error && <p role="alert">{error}</p>}{draft.kind !== 'budget' && <label>Title<input required maxLength={160} value={draft.title} onChange={e => setDraft({...draft,title:e.target.value})}/></label>}<label>Amount<input required inputMode="decimal" placeholder="0.00" value={draft.amount} onChange={e => setDraft({...draft,amount:e.target.value})}/></label><label>Currency<select value={draft.currency} onChange={e => setDraft({...draft,currency:e.target.value as Currency})}>{currencies.map(c => <option key={c}>{c}</option>)}</select></label><label>Category<input required maxLength={40} value={draft.category} onChange={e => setDraft({...draft,category:e.target.value})}/></label>{draft.kind !== 'budget' && <label>Member or source (optional)<input maxLength={40} value={draft.member} onChange={e => setDraft({...draft,member:e.target.value})}/></label>}<label>{draft.kind === 'budget' ? 'Month (choose any day)' : draft.kind === 'bill' ? 'First due date' : 'Date'}<input required type="date" value={draft.date} onChange={e => setDraft({...draft,date:e.target.value})}/></label>{draft.kind === 'bill' && <><label className="choice"><input type="checkbox" checked={draft.monthly} onChange={e => setDraft({...draft,monthly:e.target.checked})}/> Repeat monthly</label>{draft.monthly && <label>End date (optional)<input type="date" min={draft.date} value={draft.end} onChange={e => setDraft({...draft,end:e.target.value})}/></label>}</>}<button className="button dark" disabled={busy}>Save</button></form></Dialog>}
    {payment && <Dialog title="Record bill payment" onDismiss={() => { if (!busy) { setPayment(null); setError('') } }}><form className="editor" onSubmit={e => { e.preventDefault(); void pay() }}>{error && <p role="alert">{error}</p>}<p>{payment.bill.title} · due {payment.date}</p><label>Actual payment date<input required type="date" value={paymentDate} onChange={e => setPaymentDate(e.target.value)}/></label><label>Amount paid ({payment.bill.currency})<input required inputMode="decimal" value={paymentAmount} onChange={e => setPaymentAmount(e.target.value)}/></label><p className="hint">Records a full settlement, not a partial payment.</p><button className="button dark" disabled={busy}>Record payment</button></form></Dialog>}
    {remove && <Dialog title="Confirm deletion" onDismiss={() => { if (!busy) { setRemove(null); setError('') } }}>{error && <p role="alert">{error}</p>}<p>Remove {remove.title}? Removing a linked payment reopens that bill. This action changes local records only.</p><div className="bar"><button className="button" disabled={busy} onClick={() => setRemove(null)}>Cancel</button><button className="button dark" disabled={busy} onClick={() => void deleteRecord()}>Delete record</button></div></Dialog>}
  </div>
}
