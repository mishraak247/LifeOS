import { captureGroceryItem, captureGroceryList, restoreGrocery } from './trash-grocery'
import { captureTask, restoreTask } from './trash-task'
import { retentionMs, unexpiredTrash } from './trash-lifecycle'
import type { Planner, TrashRecord } from './schema'

export type TrashTarget = { kind: 'task'; id: string; from?: string } | { kind: 'grocery-list' | 'grocery-item'; id: string }

// Call these inside usePlanner.write; app relations and the Dexie revision check
// validate and persist the complete graph, or roll back the whole change.
export function moveToTrash(draft: Planner, target: TrashTarget, id: string, now = Date.now()) {
  if (draft.trash.some(row => row.id === id)) throw Error('This Trash entry already exists.')
  const payload = target.kind === 'task'
    ? captureTask(draft, target.id, target.from)
    : target.kind === 'grocery-list'
      ? captureGroceryList(draft, target.id)
      : captureGroceryItem(draft, target.id)
  draft.trash = [...unexpiredTrash(draft.trash, now), { id, deletedAt: now, expiresAt: now + retentionMs, payload }]
}

export function restoreTrash(draft: Planner, id: string, now = Date.now()) {
  const entry = draft.trash.find(row => row.id === id)
  if (!entry || entry.expiresAt <= now) throw Error('This Trash entry no longer exists or has expired.')
  if (entry.payload.kind === 'task') restoreTask(draft, entry.payload)
  else restoreGrocery(draft, entry.payload)
  draft.trash = draft.trash.filter(row => row.id !== id)
}

export function permanentlyRemove(draft: Planner, id: string) {
  draft.trash = draft.trash.filter(row => row.id !== id)
}

export function trashTitle({ payload }: TrashRecord) {
  return payload.kind === 'task' ? payload.task.title
    : payload.kind === 'grocery-list' ? payload.list.title : payload.item.title
}
