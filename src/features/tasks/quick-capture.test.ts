import { describe, expect, it } from 'vitest'
import { parseQuickCapture } from './quick-capture'

const now = new Date(2026, 11, 31, 23, 59)

describe('plain-language task preview', () => {
  it('recognizes the audited fixture and rolls local dates across years', () => {
    expect(parseQuickCapture('Call the dentist tomorrow at 3pm', now))
      .toEqual({ title: 'Call the dentist', date: '2027-01-01', time: '15:00' })
  })
  it('accepts explicit local day with or without a time', () => {
    expect(parseQuickCapture('Pay rent TODAY', now)).toEqual({ title: 'Pay rent', date: '2026-12-31' })
    expect(parseQuickCapture('Check server today at 00:05', now)?.time).toBe('00:05')
    expect(parseQuickCapture('Check server tomorrow at 23:50', now)?.time).toBe('23:50')
  })
  it('handles midnight, noon and spaced meridiem', () => {
    expect(parseQuickCapture('Example today at 12 am', now)?.time).toBe('00:00')
    expect(parseQuickCapture('Example today at 12:45 PM', now)?.time).toBe('12:45')
  })
  it.each(['today at 3', 'today at 24:30', 'today at 3:99pm', 'today at 15pm', 'today at 5:00', 'tomorrow at noon', 'next week', 'tomorrow at 3pm and 4pm', 'today or tomorrow', 'next Monday tomorrow', 'after 5 tomorrow'])('does not guess or remove ambiguous scheduling text: %s', (suffix) => {
    const title = 'Call ' + suffix
    expect(parseQuickCapture(title, now)).toEqual({ title })
  })
  it('rejects blank, multiline or overlong input', () => {
    expect(parseQuickCapture(' ', now)).toBeNull()
    expect(parseQuickCapture('Call\nDad', now)).toBeNull()
    expect(parseQuickCapture('a'.repeat(161), now)).toBeNull()
    expect(parseQuickCapture('a'.repeat(210), now)).toBeNull()
  })
})
