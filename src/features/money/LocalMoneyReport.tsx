import { useState } from 'react'
import { formatDate, parseDay } from '../../lib/date'
import { comparisonBands, moneyText, type Currency, type MoneyEntry } from './domain'

export function LocalMoneyReport({ entries, members, from, to, currency, weekly, weekStart }: {
  entries: MoneyEntry[]; members: string[]; from: string; to: string; currency: Currency; weekly: boolean; weekStart: number
}) {
  const [filter, setFilter] = useState('')
  const member = members.includes(filter.slice(1)) && filter.startsWith(':') ? filter.slice(1) : null
  const selected = filter === 'none' ? entries.filter(e => !e.member) : member ? entries.filter(e => e.member === member) : entries
  const rows = comparisonBands(selected, from, to, currency, weekly ? 'day' : 'week', weekStart)
  const fmt = (n: number) => moneyText(n, currency)
  const label = (d: string) => formatDate(parseDay(d)!, { month: 'short', day: 'numeric' })
  const income = rows.reduce((n, row) => n + row.income, 0)
  const spending = rows.reduce((n, row) => n + row.spending, 0)
  const max = Math.max(1, ...rows.flatMap(row => [row.income, row.spending]))
  return <section className="surface panel money-panel local-money-report" aria-labelledby="money-report-heading">
    <div className="money-section"><h2 id="money-report-heading">Income and spending comparison</h2><label className="money-report-scope">Report member
      <select value={filter === 'none' || member ? filter : ''} onChange={e => setFilter(e.target.value)}>
        <option value="">Whole budget</option><option value="none">Unassigned only</option>
        {members.map(name => <option value={':'+name} key={name}>{name}</option>)}
      </select>
    </label></div>
    <p className="hint">Actual recorded income and expenses for this period in {currency}. The member filter affects this comparison only; budgets and bills above still show the whole budget.</p>
    <div className="money-metrics money-report-totals"><div><small>Comparison income</small><b>{fmt(income)}</b></div><div><small>Comparison spending</small><b>{fmt(spending)}</b></div><div><small>Comparison net</small><b>{fmt(income-spending)}</b></div></div>
    {income === 0 && spending === 0 ? <p className="hint">No recorded transactions for this selection.</p> :
      <ul className="money-report-bands" aria-label={weekly ? 'Daily comparison' : 'Weekly comparison'}>
        {rows.map(row => <li key={row.from}>
          <span><time dateTime={row.from}>{label(row.from)}</time>{row.from !== row.to && <> – <time dateTime={row.to}>{label(row.to)}</time></>}</span>
          <div><span>Income</span><div className="money-track" aria-hidden="true"><span className="report-bar-income" style={{width: `${row.income/max*100}%`}} /></div><b>{fmt(row.income)}</b></div>
          <div><span>Spending</span><div className="money-track" aria-hidden="true"><span className="report-bar-expense" style={{width: `${row.spending/max*100}%`}} /></div><b>{fmt(row.spending)}</b></div>
        </li>)}
      </ul>}
  </section>
}
