import { dayKey, offsetDay, supportedDate } from '../../lib/date'

export const quickCaptureLimit = 200

export type CaptureDraft = { title: string; date?: string; time?: string }

// Parse one explicitly documented suffix. Do not remove scheduling words
// or infer dates/times from input outside this narrow grammar.
export function parseQuickCapture(input: string, now: Date): CaptureDraft | null {
  if (input.length > quickCaptureLimit || /[\r\n]/u.test(input) || input.includes(String.fromCharCode(0))) return null
  const text = input.trim()
  if (!text) return null
  const fallback = () => text.length <= 160 ? { title: text } : null
  const match = /^(.*?)\s+(today|tomorrow)(?:\s+at\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)?)?$/iu.exec(text)
  if (!match) return fallback()
  const [, titleText, relative, hours, minutes, marker] = match
  const title = titleText!.trim()
  if (!title || title.length > 160 || /\b(?:today|tomorrow|yesterday)\b|\b(?:next|this|last)\s+(?:mon(?:day)?|tue(?:sday)?|wed(?:nesday)?|thu(?:rsday)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?)\b|\b(?:at|by|before|after|around|about)\s+(?:\d{1,2}(?=\s|:|[ap]m|$)|noon\b|midnight\b)/iu.test(title)) return fallback()
  let time: string | undefined
  if (hours !== undefined) {
    const hour = Number(hours)
    const minute = Number(minutes ?? 0)
    if (minute > 59 || (marker ? hour < 1 || hour > 12 : hours.length !== 2 || minutes === undefined || hour > 23)) return fallback()
    const hour24 = marker ? hour % 12 + (marker.toLowerCase() === 'pm' ? 12 : 0) : hour
    time = String(hour24).padStart(2, '0') + ':' + String(minute).padStart(2, '0')
  }
  const date = offsetDay(now, relative!.toLowerCase() === 'tomorrow' ? 1 : 0)
  return supportedDate(date) ? { title, date: dayKey(date), ...(time === undefined ? {} : { time }) } : fallback()
}
