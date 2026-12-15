/** Report sessions by local completion date; never alter stored deadlines. */
export function focusReportStart(period: 'All time'|'Today'|'This week'|'This month', now: number, weekStart: 'Monday'|'Sunday'|'Saturday') {
  if (period === 'All time') return 0
  const day = new Date(now)
  day.setHours(0,0,0,0)
  if (period === 'This month') day.setDate(1)
  if (period === 'This week') {
    const first = weekStart === 'Monday' ? 1 : weekStart === 'Saturday' ? 6 : 0
    day.setDate(day.getDate() - (day.getDay() - first + 7) % 7)
  }
  return day.getTime()
}
