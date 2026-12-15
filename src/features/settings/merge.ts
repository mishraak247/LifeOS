import { notebookTrashNoteIds } from '../../db/trash-notebook'
import { validate, type Planner } from '../../db/schema'
import { inspect, references } from '../../db/living'

export const sections = [
  { label: 'Tasks and history', keys: ['tasks', 'logs'] },
  { label: 'Projects', keys: ['projects'] },
  { label: 'Calendar', keys: ['events'] },
  { label: 'Care, habits and history', keys: ['habits', 'checks'] },
  { label: 'Products', keys: ['products'] },
  { label: 'Grocery lists and items', keys: ['lists', 'items'] },
  { label: 'Recipes and meals', keys: ['recipes', 'meals'] },
  { label: 'Notebook and folders', keys: ['notes', 'folders'] },
  { label: 'Money, bills and budgets', keys: ['moneyEntries', 'moneyBills', 'moneyBudgets'] },
  { label: 'Vision boards', keys: ['visionBoards'] },
  { label: 'Goals', keys: ['goals'] },
  { label: 'Trackers', keys: ['advancedTrackers'] },
  { label: 'Supplements and stock', keys: ['supplements'] },
  { label: 'Fitness plans and sessions', keys: ['workoutPlans', 'workoutSessions'] },
  { label: 'Focus history and timer', keys: ['focusRuns'] },
  { label: 'Reminders', keys: ['reminders'] },
  { label: 'Personal rules', keys: ['principles'] },
] as const

type Table = (typeof sections)[number]['keys'][number]
function identity(key: Table, row: unknown) {
  const r = row as { id?: string; taskId?: string; habitId?: string; date?: string }
  return key === 'logs' ? `${r.taskId}/${r.date}` : key === 'checks' ? `${r.habitId}/${r.date}` : r.id!
}
// Validated planner records are JSON data. Object property order is not part
// of record identity; array order and all actual field values still matter.
function canonicalRecord(row: unknown) {
  return JSON.stringify(row, (_key, value: unknown) => {
    if (value === null || typeof value !== 'object' || Array.isArray(value)) return value
    return Object.fromEntries(Object.entries(value).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0))
  })
}
function withoutOccurrenceMarkers<T extends Planner[Table][number]>(row: T): T {
  if (!('trashExclusions' in row)) return row
  const copy = { ...row }
  delete copy.trashExclusions
  return copy
}
async function identicalBlob(a: Blob, b: Blob) {
  if (a === b) return true
  if (a.size !== b.size || a.type !== b.type) return false
  const x = new Uint8Array(await a.arrayBuffer()), y = new Uint8Array(await b.arrayBuffer())
  return x.every((n, i) => n === y[i])
}
// Conservative merge: identical records are skipped; conflicting IDs and broken
// dependencies block the entire operation. No records are silently overwritten.
export async function planMerge(base: Planner, incoming: Planner, selected: readonly number[]) {
  const next: Planner = { ...base }
  let added = 0, skipped = 0, images = 0
  const managed = new Set(incoming.trash.flatMap(({payload:p}) =>
    p.kind === 'notebook-note' || p.kind === 'notebook-folder' ? notebookTrashNoteIds(p) : []))
  for (const index of selected) {
    const section = sections[index]
    if (!section) throw Error('Unknown import section.')
    for (const key of section.keys) {
      const rows: (Planner[Table][number])[] = [...base[key]]
      const map = new Map(rows.map((r) => [identity(key, r), r]))
      for (const input of incoming[key]) {
        const row = key === 'events' ? withoutOccurrenceMarkers(input) : input
        if (key === 'notes' && managed.has(identity(key, row))) { skipped++; continue }
        const id = identity(key, row), existing = map.get(id)
        if (existing) {
          if (canonicalRecord(key === 'events' ? withoutOccurrenceMarkers(existing) : existing) !== canonicalRecord(row)) throw Error(`Conflict in ${key}: ${id}. No records changed. Deselect that section or use full replacement after a backup.`)
          skipped++
        } else { rows.push(row); map.set(id, row); added++ }
      }
      Object.assign(next, { [key]: rows })
    }
  }
  const needed = references(next), incomingRefs = new Set<string>()
  // Check only assets referenced by imported sections, not unrelated media.
  for (const index of selected) {
    for (const key of sections[index]!.keys) {
      if (key === 'products' || key === 'recipes') for (const row of incoming[key]) if (row.photo) incomingRefs.add(row.photo)
    }
  }
  // Inspect selected notebook documents with the same canonical reference helper.
  if (selected.includes(7)) for (const n of incoming.notes) for (const id of inspect(n.doc).images) incomingRefs.add(id)
  if (selected.includes(9)) for (const board of incoming.visionBoards) for (const layer of board.layers) if (layer.asset) incomingRefs.add(layer.asset)
  next.assets = [...base.assets]
  const assets = new Map(base.assets.map((a) => [a.id, a]))
  for (const a of incoming.assets) {
    if (!needed.has(a.id) || !incomingRefs.has(a.id)) continue
    const old = assets.get(a.id)
    if (old) {
      if (!await identicalBlob(old.blob, a.blob)) throw Error('An imported image conflicts with a local image. No records changed.')
    } else { next.assets.push(a); assets.set(a.id, a); images++ }
  }
  // The existing canonical validator checks cross-module links, recurrence,
  // duplicate meal slots, folder hierarchy and all other invariants.
  return { next: validate(next), added, skipped, images }
}
