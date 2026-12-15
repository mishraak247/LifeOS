import { captureArchived, restoreArchived, type ArchivedKind } from './trash-archived'
import { captureProduct, restoreProduct } from './trash-product'
import { captureMeal, captureRecipe, restoreFood } from './trash-food'
import { captureGoal, captureWorkoutSession, restoreGoal, restoreWorkoutSession } from './trash-goal-fitness'
import { captureMoney, restoreMoney } from './trash-money'
import { captureEventOccurrence, pruneExpiredEventOccurrences, releaseOccurrenceMarker, restoreEventOccurrence } from './trash-occurrence'
import { captureEvent, captureReminder, captureVisionBoard, restoreEvent, restoreReminder, restoreVisionBoard } from './trash-schedule'
import { captureProject, restoreProject } from './trash-project'
import { captureNotebookNote, captureNotebookFolder, restoreNotebook, notebookTrashNoteIds } from './trash-notebook'
import { captureGroceryItem, captureGroceryList, restoreGrocery } from './trash-grocery'
import { captureTask, restoreTask } from './trash-task'
import { retentionMs } from './trash-lifecycle'
import type { Planner, TrashRecord } from './schema'

export type TrashTarget = { kind: 'task'; id: string; from?: string } | { kind: 'event-occurrence'; id: string; origin: string } | { kind: 'grocery-list' | 'grocery-item' | 'project' | 'notebook-note' | 'notebook-folder' | 'reminder' | 'event' | 'vision-board' | 'money-entry' | 'money-bill' | 'money-budget' | 'meal' | 'recipe' | 'goal' | 'workout-session' | 'product' | ArchivedKind; id: string }

// Call these inside usePlanner.write; app relations and the Dexie revision check
// validate and persist the complete graph, or roll back the whole change.
export function moveToTrash(draft: Planner, target: TrashTarget, id: string, now = Date.now()) {
  if (draft.trash.some(row => row.id === id)) throw Error('This Trash entry already exists.')
  if (target.kind === 'event' || target.kind === 'event-occurrence') pruneExpiredEventOccurrences(draft, target.id, now)
  const payload = target.kind === 'task' ? captureTask(draft, target.id, target.from)
    : target.kind === 'grocery-list' ? captureGroceryList(draft, target.id)
    : target.kind === 'grocery-item' ? captureGroceryItem(draft, target.id)
    : target.kind === 'project' ? captureProject(draft, target.id)
    : target.kind === 'notebook-note' ? captureNotebookNote(draft, target.id)
    : target.kind === 'notebook-folder' ? captureNotebookFolder(draft, target.id)
    : target.kind === 'reminder' ? captureReminder(draft, target.id)
    : target.kind === 'event' ? captureEvent(draft, target.id)
    : target.kind === 'event-occurrence' ? captureEventOccurrence(draft, target.id, target.origin, id)
    : target.kind === 'money-entry' || target.kind === 'money-bill' || target.kind === 'money-budget' ? captureMoney(draft, target.kind, target.id, now)
    : target.kind === 'meal' ? captureMeal(draft,target.id)
    : target.kind === 'product' ? captureProduct(draft,target.id)
    : target.kind === 'recipe' ? captureRecipe(draft,target.id)
    : target.kind === 'goal' ? captureGoal(draft,target.id)
    : target.kind === 'workout-session' ? captureWorkoutSession(draft,target.id)
    : target.kind === 'vision-board' ? captureVisionBoard(draft, target.id)
    : captureArchived(draft, target.kind, target.id)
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
  else if (entry.payload.kind === 'event-occurrence') restoreEventOccurrence(draft, entry.payload, id)
  else if (entry.payload.kind === 'vision-board') restoreVisionBoard(draft,entry.payload)
  else if (entry.payload.kind === 'money-entry' || entry.payload.kind === 'money-bill' || entry.payload.kind === 'money-budget') restoreMoney(draft, entry.payload)
  else if (entry.payload.kind === 'product') restoreProduct(draft,entry.payload)
  else if (entry.payload.kind === 'meal' || entry.payload.kind === 'recipe') restoreFood(draft,entry.payload)
  else if (entry.payload.kind === 'goal') restoreGoal(draft,entry.payload)
  else if (entry.payload.kind === 'workout-session') restoreWorkoutSession(draft,entry.payload)
  else if (entry.payload.kind === 'grocery-list' || entry.payload.kind === 'grocery-item') restoreGrocery(draft, entry.payload)
  else restoreArchived(draft, entry.payload)
  draft.trash = draft.trash.filter(row => row.id !== id)
}

export function permanentlyRemove(draft: Planner, id: string) {
  const payload = draft.trash.find(row => row.id === id)?.payload
  if (payload?.kind === 'event-occurrence') {
    const event = draft.events.find(row => row.id === payload.eventId)
    if (event) releaseOccurrenceMarker(event, id)
  }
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
  if (payload.kind === 'event-occurrence') return payload.title + ' · ' + payload.origin
  if (payload.kind === 'vision-board') return payload.board.title
  if (payload.kind === 'money-entry') return payload.entry.title
  if (payload.kind === 'money-bill') return payload.bill.title
  if (payload.kind === 'money-budget') return payload.budget.category
  if (payload.kind === 'meal') return payload.meal.title
  if (payload.kind === 'product') return payload.product.title
  if (payload.kind === 'recipe') return payload.recipe.title
  if (payload.kind === 'goal') return payload.goal.title
  if (payload.kind === 'workout-session') return payload.session.title
  if (payload.kind === 'habit') return payload.habit.title
  if (payload.kind === 'tracker') return payload.tracker.title
  if (payload.kind === 'supplement') return payload.supplement.title
  if (payload.kind === 'workout-plan') return payload.plan.title
  if (payload.kind === 'principle') return payload.principle.title
  return payload.folders.find(f => f.id === payload.rootId)?.title ?? 'Folder'
}
