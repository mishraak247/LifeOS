import { ChevronLeft, ChevronRight } from 'lucide-react'
import { formatDate, supportedDate } from '../lib/date'

function adjacentMonth(value: Date, direction: number) {
  const target = new Date(value)
  target.setDate(1)
  target.setMonth(target.getMonth() + direction)
  return supportedDate(target) ? target : null
}

/** Browsing dates in the compact rail is independent from selecting an agenda date. */
export function CalendarMonthNavigation({ displayed, selected, onBrowse, onReset }: {
  displayed: Date
  selected: Date
  onBrowse: (month: Date) => void
  onReset: () => void
}) {
  const previous = adjacentMonth(displayed, -1), next = adjacentMonth(displayed, 1)
  const browsing = displayed.getMonth() !== selected.getMonth() || displayed.getFullYear() !== selected.getFullYear()
  return <>
    <div className="calendar-mini-navigation">
      <button className="icon-button" type="button" aria-label="Browse previous month" disabled={!previous} onClick={() => previous && onBrowse(previous)}>
        <ChevronLeft aria-hidden />
      </button>
      <strong aria-live="polite">{formatDate(displayed, { month: 'long', year: 'numeric' })}</strong>
      <button className="icon-button" type="button" aria-label="Browse next month" disabled={!next} onClick={() => next && onBrowse(next)}>
        <ChevronRight aria-hidden />
      </button>
    </div>
    {browsing && <button className="button mini-return" type="button" onClick={onReset}>Back to selected month</button>}
  </>
}
