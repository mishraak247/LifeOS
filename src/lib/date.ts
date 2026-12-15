// Keep calendar operations in local time at noon, away from most clock changes.
// Date keys are Gregorian even when the browser uses another display calendar.
export function dayKey(day: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return [String(day.getFullYear()).padStart(4, '0'), pad(day.getMonth() + 1), pad(day.getDate())].join('-')
}

export function parseDay(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null
  const date = new Date(value + 'T12:00:00')
  return supportedDate(date) && dayKey(date) === value ? date : null
}

export function offsetDay(date: Date, days: number): Date {
  const result = new Date(date)
  result.setHours(12, 0, 0, 0)
  result.setDate(result.getDate() + days)
  return result
}

export function sevenDays(start: Date): Date[] {
  return Array.from({ length: 7 }, (_, i) => offsetDay(start, i))
}

export function weekOf(day: Date, first = 1): Date[] {
  return sevenDays(offsetDay(day, -((day.getDay() + 7 - first) % 7)))
}

export function formatDate(date: Date, options: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat(undefined, { calendar: 'gregory', ...options }).format(date)
}

export function longDate(day: Date): string {
  return formatDate(day, { dateStyle: 'full' })
}

export function relativeHome(day: Date, today: Date): string {
  return dayKey(day) === dayKey(today) ? '/' : '/?date=' + dayKey(day)
}

export function supportedDate(day: Date): boolean {
  return day.getFullYear() >= 1 && day.getFullYear() <= 9999
}
