import type { Planner } from './schema'
type Folder = Planner['folders'][number]
export type NotebookTrashPayload =
  | { kind: 'notebook-note'; noteId: string; title: string }
  | { kind: 'notebook-folder'; rootId: string; folders: Folder[]; notes: { noteId: string; folderId: string }[] }
export function captureNotebookNote(state: Planner, id: string): Extract<NotebookTrashPayload, { kind: 'notebook-note' }> {
  const note = state.notes.find(n => n.id === id && !n.trash)
  if (!note) throw Error('This note does not exist or is already in Trash.')
  note.trash = true
  return { kind: 'notebook-note', noteId: id, title: note.title }
}
export function captureNotebookFolder(state: Planner, id: string): Extract<NotebookTrashPayload, { kind: 'notebook-folder' }> {
  if (!state.folders.some(f => f.id === id)) throw Error('This folder no longer exists.')
  const children = new Map<string, string[]>()
  for (const f of state.folders) if (f.parent) {
    const siblings = children.get(f.parent) ?? []
    siblings.push(f.id)
    children.set(f.parent, siblings)
  }
  const found = new Set<string>(), pending = [id]
  while (pending.length) {
    const next = pending.pop()!
    if (found.has(next)) continue
    found.add(next)
    for (const child of children.get(next) ?? []) pending.push(child)
  }
  const folders = state.folders.filter(f => found.has(f.id)).map(f => ({ ...f }))
  const notes: { noteId: string; folderId: string }[] = []
  for (const n of state.notes) if (n.folder && found.has(n.folder)) {
    if (n.trash) throw Error('Restore or remove notes already in Trash for this folder first.')
    notes.push({ noteId: n.id, folderId: n.folder })
  }
  const noteIds = new Set(notes.map(n => n.noteId))
  for (const note of state.notes) if (noteIds.has(note.id)) {
    note.trash = true
    delete note.folder
  }
  state.folders = state.folders.filter(f => !found.has(f.id))
  return { kind: 'notebook-folder', rootId: id, folders, notes }
}
export function notebookTrashNoteIds(payload: NotebookTrashPayload): string[] {
  return payload.kind === 'notebook-note' ? [payload.noteId] : payload.notes.map(n => n.noteId)
}
export function restoreNotebook(state: Planner, payload: NotebookTrashPayload) {
  const saved = new Map(state.notes.map(n => [n.id, n]))
  if (payload.kind === 'notebook-note') {
    const note = saved.get(payload.noteId)
    if (!note?.trash) throw Error('This note is no longer in Trash.')
    note.trash = false
    return
  }
  const live = new Map(state.folders.map(f => [f.id, f])), subtree = new Map<string, Folder>()
  for (const f of payload.folders) {
    if (live.has(f.id) || subtree.has(f.id)) throw Error('A folder with this ID already exists.')
    subtree.set(f.id, f)
  }
  const root = subtree.get(payload.rootId)
  if (!root) throw Error('The saved folder is incomplete.')
  if (root.parent && !live.has(root.parent)) throw Error('Restore the parent folder first.')
  for (const f of subtree.values()) {
    const seen = new Set([f.id])
    let current = f, reachedRoot = f.id === root.id
    while (current.parent) {
      const parent = subtree.get(current.parent) ?? live.get(current.parent)
      if (!parent || seen.has(parent.id) || seen.size > 32) throw Error('The folder hierarchy has changed.')
      seen.add(parent.id)
      current = parent
      if (current.id === root.id) reachedRoot = true
    }
    if (!reachedRoot) throw Error('The saved folder contains a disconnected folder.')
  }
  const seenNotes = new Set<string>()
  for (const link of payload.notes) {
    const n = saved.get(link.noteId)
    if (!subtree.has(link.folderId) || !n?.trash || n.folder !== undefined || seenNotes.has(link.noteId))
      throw Error('A saved note is missing or belongs to a different folder.')
    seenNotes.add(link.noteId)
  }
  for (const f of subtree.values()) state.folders.push({ ...f })
  for (const link of payload.notes) {
    const note = saved.get(link.noteId)!
    note.folder = link.folderId
    note.trash = false
  }
}
