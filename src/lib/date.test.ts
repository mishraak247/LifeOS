import { describe, expect, it } from 'vitest'
import { dayKey, offsetDay, parseDay, relativeHome, sevenDays, weekOf } from './date'

describe('local calendar keys', () => {
  it('accepts Feb 29 only in a leap year', () => {
    expect(dayKey(parseDay('2024-02-29')!)).toBe('2024-02-29')
    expect(parseDay('2023-02-29')).toBeNull()
    expect(parseDay('2100-02-29')).toBeNull()
  })

  it.each(['', '2026-1-02', '0000-01-01', '2026-02-31', '2026-00-01', '2026-05-09T12:00Z'])(
    'rejects malformed input "%s"', value => expect(parseDay(value)).toBeNull(),
  )

  it('keeps one Monday–Sunday strip when the year changes', () => {
    const days = weekOf(new Date(2027, 0, 3, 23, 59)).map(dayKey)
    expect(days).toEqual([
      '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31',
      '2027-01-01', '2027-01-02', '2027-01-03',
    ])
  })

  it.each(['2026-03-07', '2026-10-31'])('advances by calendar day across %s without mutating the input', key => {
    const start = parseDay(key)!
    const days = sevenDays(start)
    expect(new Set(days.map(dayKey)).size).toBe(7)
    expect(days.every(day => day.getHours() === 12)).toBe(true)
    expect(dayKey(offsetDay(days[6]!, -6))).toBe(key)
    expect(dayKey(start)).toBe(key)
  })

  it('keeps today dynamic and links other days using local keys', () => {
    const today = new Date(2026, 0, 1, 0, 5)
    expect(relativeHome(offsetDay(today, 0), today)).toBe('/')
    expect(relativeHome(offsetDay(today, -1), today)).toBe('/?date=2025-12-31')
  })
})
