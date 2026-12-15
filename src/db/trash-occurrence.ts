import { occurs, type Appointment, type Planner } from './schema'

const scheduleFields = ['date', 'end', 'time', 'finish', 'repeat', 'until'] as const
type Schedule = Pick<Appointment, (typeof scheduleFields)[number]>
export type EventOccurrenceTrashPayload = {
  kind: 'event-occurrence'
  eventId: string
  origin: string
  title: string
  schedule: Schedule
}

export function eventSchedule(event: Appointment): Schedule {
  const { date, end, time, finish, repeat, until } = event
  return { date, end, time, finish, repeat, until }
}

export function sameEventSchedule(a: Schedule, b: Schedule) {
  return scheduleFields.every(field => a[field] === b[field])
}

export function captureEventOccurrence(state: Planner, eventId: string, origin: string, entryId: string): EventOccurrenceTrashPayload {
  const event = state.events.find(row => row.id === eventId)
  if (!event || event.repeat === 'none' || !occurs(event, origin) || event.excluded.includes(origin))
    throw Error('This occurrence is no longer available.')
  event.excluded = [...event.excluded, origin]
  event.trashExclusions = [...(event.trashExclusions ?? []), { entryId, origin }]
  return { kind: 'event-occurrence', eventId, origin, title: event.title, schedule: eventSchedule(event) }
}

export function restoreEventOccurrence(state: Planner, payload: EventOccurrenceTrashPayload, entryId: string) {
  const event = state.events.find(row => row.id === payload.eventId)
  if (!event || !sameEventSchedule(event, payload.schedule) ||
      !event.excluded.includes(payload.origin) ||
      !event.trashExclusions?.some(marker => marker.entryId === entryId && marker.origin === payload.origin)) {
    throw Error('Calendar series or recurrence changed; this occurrence was not restored.')
  }
  event.excluded = event.excluded.filter(origin => origin !== payload.origin)
  releaseOccurrenceMarker(event, entryId)
}

export function releaseOccurrenceMarker(event: Appointment, id: string) {
  const next = event.trashExclusions?.filter(marker => marker.entryId !== id) ?? []
  if (next.length) event.trashExclusions = next
  else delete event.trashExclusions
}

export function pruneExpiredEventOccurrences(state: Planner, eventId: string, now = Date.now()) {
  const event = state.events.find(row => row.id === eventId)
  if (!event?.trashExclusions?.length) return
  const expired = new Set(state.trash.filter(row =>
    row.expiresAt <= now && row.payload.kind === 'event-occurrence' && row.payload.eventId === eventId
  ).map(row => row.id))
  if (!expired.size) return
  for (const id of expired) releaseOccurrenceMarker(event, id)
  state.trash = state.trash.filter(row => !expired.has(row.id))
}

export function checkOccurrenceTrash(state: Planner) {
  const entries = new Map(state.trash.flatMap(entry =>
    entry.payload.kind === 'event-occurrence' ? [[entry.id, entry.payload] as const] : []
  ))
  const encountered = new Set<string>()
  for (const event of state.events) {
    for (const marker of event.trashExclusions ?? []) {
      const entry = entries.get(marker.entryId)
      if (!entry || entry.eventId !== event.id || entry.origin !== marker.origin || encountered.has(marker.entryId) ||
          !event.excluded.includes(marker.origin))
        throw Error('Invalid Calendar occurrence Trash link.')
      encountered.add(marker.entryId)
    }
  }
  if (encountered.size !== entries.size ||
      state.trash.some(row => row.payload.kind === 'event' && row.payload.event.trashExclusions?.length))
    throw Error('Calendar occurrence Trash requires its original event.')
}
