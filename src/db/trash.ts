import { captureEvent, captureReminder, captureVisionBoard, restoreEvent, restoreReminder, restoreVisionBoard } from './trash-schedule'
import { captureProject, restoreProject } from './trash-project'
import { captureNotebookNote, captureNotebookFolder, restoreNotebook, notebookTrashNoteIds } from './trash-notebook'
import { captureGroceryItem, captureGroceryList, restoreGrocery } from './trash-grocery'
import { captureTask, restoreTask } from './trash-task'
import { retentionMs } from './trash-lifecycle'
import type { Planner, TrashRecord } from './schema'

export type TrashTarget = { kind: 'task'; id: string; from?: string } | { kind: 'grocery-list' | 'grocery-item' | 'project' | 'notebook-note' | 'notebook-folder' | 'reminder' | 'event' | 'vision-board'; id: string }

// Call these inside usePlanner.write; app relations and the Dexie revision check
// validate and persist the complete graph, or roll back the whole change.
export function moveToTrash(draft: Planner, target: TrashTarget, id: string, now = Date.now()) {
  if (draft.trash.some(row => row.id === id)) throw Error('This Trash entry already exists.')
  const payload = target.kind === 'task' ? captureTask(draft, target.id, target.from)
    : target.kind === 'grocery-list' ? captureGroceryList(draft, target.id)
    : target.kind === 'grocery-item' ? captureGroceryItem(draft, target.id)
    : target.kind === 'project' ? captureProject(draft, target.id)
    : target.kind === 'notebook-note' ? captureNotebookNote(draft, target.id)
    : target.kind === 'notebook-folder' ? captureNotebookFolder(draft, target.id)
    : target.kind === 'reminder' ? captureReminder(draft, target.id)
    : target.kind === 'event' ? captureEvent(draft, target.id)
    : captureVisionBoard(draft, target.id)
  draft.trash = [...draft.trash, { id, deletedAt: now, expiresAt: now + retentionMs, payload }]
}

export function restoreTrash(draft: Planner, id: string, now = Date.now()) {
  const entry = draft.trash.find(row => row.id === id)
  if (!entry || entry.expiresAt <= now) throw Error('This Trash entry no longer exists or has expired.')
  if (entry.payload.kind === 'task') restoreTask(draft, entry.payload)
  else if (entry.payload.kind === 'project') restoreProject(draft, entry.payload)
  else if (entry.payload.kind === 'notebook-note' || entry.payload.kind === 'notebook-folder') restoreNotebook(draft, entry.payload)
  else if (entry.payload.kind === 'reminder') restoreReminder(draft,entry.payload)
  else if (entry.payload.kind === 'event') restoreEvent(draft,entry.payload)
  else if (entry.payload.kind === 'vision-board') restoreVisionBoard(draft,entry.payload)
  else restoreGrocery(draft, entry.payload)
  draft.trash = draft.trash.filter(row => row.id !== id)
}

export function permanentlyRemove(draft: Planner, id: string) {
  const payload = draft.trash.find(row => row.id === id)?.payload
  if (payload?.kind === 'notebook-note' || payload?.kind === 'notebook-folder') {
    const ids = new Set(notebookTrashNoteIds(payload))
    draft.notes = draft.notes.filter(n => !n.trash || !ids.has(n.id))
  }
  draft.trash = draft.trash.filter(row => row.id !== id)
}

export function trashTitle({ payload }: TrashRecord) {
  if (payload.kind === 'task') return payload.task.title
  if (payload.kind === 'grocery-list') return payload.list.title
  if (payload.kind === 'grocery-item') return payload.item.title
  if (payload.kind === 'project') return payload.project.title
  if (payload.kind === 'notebook-note') return payload.title || 'Untitled note'
  if (payload.kind === 'reminder') return payload.reminder.title
  if (payload.kind === 'event') return payload.event.title
  if (payload.kind === 'vision-board') return payload.board.title
  return payload.folders.find(f => f.id === payload.rootId)?.title ?? 'Folder'
}
