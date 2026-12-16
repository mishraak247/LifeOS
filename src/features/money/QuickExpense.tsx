import { useEffect, useRef, useState } from 'react'
import { usePlanner } from '../../app/planner'
import { parseDay } from '../../lib/date'
import { minorUnits, type Currency } from './domain'

const defaults = [
  ['Housing', '#72977d'], ['Groceries', '#bf9a57'], ['Transport', '#7198b2'],
  ['Bills & subscriptions', '#8f89b8'], ['Loans', '#c58a62'], ['Eating out & entertainment', '#b7858a'],
  ['Clothing', '#9d8f82'], ['Health', '#73998e'], ['Other', '#888888'],
] as const

export function QuickExpense({ day, currency, categoryNames, members, onSaved, autoFocus = false }: {
  autoFocus?: boolean
  day: string
  currency: Currency
  categoryNames: string[]
  members: string[]
  onSaved: (date: string, currency: Currency) => void
}) {
  const { write } = usePlanner()
  const pending = useRef(false)
  const amountField = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [category, setCategory] = useState('Other')
  const categories = [...new Set([...defaults.map(([name]) => name), ...categoryNames])]
  useEffect(() => {
    if (!autoFocus) return
    const frame = requestAnimationFrame(() => amountField.current?.focus())
    return () => cancelAnimationFrame(frame)
  }, [autoFocus])

  return (
    <section className="surface panel money-panel" aria-labelledby="money-quick-title">
      <h2 id="money-quick-title">Quick expense</h2>
      <form className="editor money-quick" aria-label="Quick expense" onSubmit={async (event) => {
        event.preventDefault()
        if (pending.current) return
        const form = event.currentTarget
        const values = new FormData(form)
        setMessage('')
        setError('')
        pending.current = true
        setBusy(true)
        try {
          const amount = minorUnits(String(values.get('amount') ?? ''))
          const date = String(values.get('date') ?? '')
          if (!parseDay(date)) throw Error('Choose a valid expense date.')
          const category = String(values.get('category') ?? '').trim()
          if (!category) throw Error('Enter an expense category.')
          const title = String(values.get('title') ?? '').trim() || category
          const member = String(values.get('member') ?? '').trim()
          const id = crypto.randomUUID()
          const ok = await write(draft => {
            draft.moneyEntries.push({ id, title, amount, category, date, currency, kind: 'expense', member })
          })
          if (!ok) { setError('Expense did not save. Your entries are still here so you can retry.'); return }
          form.reset()
          setCategory('Other')
          setMessage('Expense saved locally.')
          onSaved(date, currency)
          amountField.current?.focus()
        } catch (cause) {
          setError(cause instanceof Error ? cause.message : 'Could not save expense.')
        } finally {
          pending.current = false
          setBusy(false)
        }
      }}>
        <label>Amount ({currency})<input ref={amountField} name="amount" inputMode="decimal" placeholder="0.00" required /></label>
        <label>What for? (optional)<input name="title" maxLength={160} /></label>
        <label>Expense date<input key={day} type="date" name="date" defaultValue={day} required /></label>
        <label>Expense category<input name="category" list="quick-expense-categories" value={category} onChange={e => setCategory(e.target.value)} maxLength={40} required /></label>
        <datalist id="quick-expense-categories">{categories.map(name => <option key={name} value={name} />)}</datalist>
        <div className="wide money-chips" role="group" aria-label="Category suggestions">
          {defaults.map(([name, color]) => <button type="button" className="button money-chip" aria-pressed={category === name} key={name} onClick={() => setCategory(name)}>
            <span className="money-swatch" style={{ background: color }} aria-hidden="true" />{name}
          </button>)}
        </div>
        <label className="wide">Person or shared expense (optional)<input name="member" list="quick-expense-members" maxLength={40} placeholder="For example, Shared" /></label>
        <datalist id="quick-expense-members">{members.map(member => <option key={member} value={member} />)}</datalist>
        <button className="button dark wide" disabled={busy}>Add expense</button>
        {error && <p className="wide" role="alert">{error}</p>}
        <p className="wide hint" role="status">{message}</p>
      </form>
    </section>
  )
}
