import type { Planner, Project } from './schema'
type TaskLink = { id: string; column?: string | undefined }
export type ProjectTrashPayload = { kind: 'project'; project: Project; taskLinks: TaskLink[]; noteIds: string[] }
const clone = (project: Project): Project => ({ ...project, columns: [...project.columns] })
export function captureProject(state: Planner, id: string): ProjectTrashPayload {
  const project = state.projects.find(item => item.id === id)
  if (!project) throw Error('Project no longer exists.')
  const tasks = state.tasks.filter(t => t.projectId === id)
  const notes = state.notes.filter(n => n.project === id)
  const payload: ProjectTrashPayload = { kind: 'project', project: clone(project),
    taskLinks: tasks.map(t => ({ id: t.id, ...(t.column === undefined ? {} : { column: t.column }) })),
    noteIds: notes.map(n => n.id) }
  for (const task of tasks) { delete task.projectId; delete task.column }
  for (const note of notes) delete note.project
  state.projects = state.projects.filter(item => item.id !== id)
  return payload
}
export function restoreProject(state: Planner, payload: ProjectTrashPayload) {
  const { project, taskLinks, noteIds } = payload
  if (state.projects.some(item => item.id === project.id)) throw Error('A project already uses this ID.')
  const links = new Map(taskLinks.map(link => [link.id, link]))
  const ids = new Set(noteIds)
  if (links.size !== taskLinks.length || ids.size !== noteIds.length) throw Error('Duplicate link in project Trash entry.')
  for (const link of links.values()) if (link.column === 'Done' || !project.columns.includes(link.column ?? 'To do'))
    throw Error('A task column in the deleted project is invalid.')
  if (state.trash.some(row => row.expiresAt > Date.now() && row.payload.kind === 'task' && !row.payload.from && links.has(row.payload.task.id)))
    throw Error('Restore the linked task first, or permanently remove it from Trash.')
  const tasks = state.tasks.filter(t => links.has(t.id))
  const notes = state.notes.filter(n => ids.has(n.id))
  if (tasks.some(t => t.projectId !== undefined || t.column !== undefined))
    throw Error('A task is now assigned to another project. Unlink it before restoring this project.')
  if (notes.some(n => n.project !== undefined))
    throw Error('A note is now linked to another project. Unlink it before restoring this project.')
  state.projects.push(clone(project))
  for (const task of tasks) {
    task.projectId = project.id
    const column = links.get(task.id)!.column
    if (column !== undefined) task.column = column
  }
  for (const note of notes) note.project = project.id
}
