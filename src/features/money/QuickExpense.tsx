import { useEffect, useRef, useState } from 'react'
import { usePlanner } from '../../app/planner'
import { parseDay } from '../../lib/date'
import { minorUnits, type Currency } from './domain'

export function QuickExpense({ day, currency, onSaved, autoFocus = false }: {
  autoFocus?: boolean
  day: string
  currency: Currency
  onSaved: (date: string, currency: Currency) => void
}) {
  const { write } = usePlanner()
  const pending = useRef(false)
  const amountField = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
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
          const id = crypto.randomUUID()
          const ok = await write(draft => {
            draft.moneyEntries.push({ id, title, amount, category, date, currency, kind: 'expense', member: '' })
          })
          if (!ok) { setError('Expense did not save. Your entries are still here so you can retry.'); return }
          form.reset()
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
        <label>Expense category<input name="category" list="quick-expense-categories" defaultValue="Other" maxLength={40} required /></label>
        <datalist id="quick-expense-categories">
          {['Groceries', 'Housing', 'Transport', 'Bills & subscriptions', 'Health', 'Entertainment', 'Other'].map(category =>
            <option key={category} value={category} />
          )}
        </datalist>
        <button className="button dark wide" disabled={busy}>Add expense</button>
        {error && <p className="wide" role="alert">{error}</p>}
        <p className="wide hint" role="status">{message}</p>
      </form>
    </section>
  )
}
