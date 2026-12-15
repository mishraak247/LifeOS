import type { Reminder } from './productivity'
import type { Appointment, Planner } from './schema'
export type ReminderTrashPayload = { kind: 'reminder'; reminder: Reminder }
export type EventTrashPayload = { kind: 'event'; event: Appointment }
export type VisionTrashPayload = {kind:'vision-board'; board:Planner['visionBoards'][number]}
const cloneEvent = (event: Appointment): Appointment => ({ ...event, excluded: [...event.excluded] })
const cloneBoard = (board: VisionTrashPayload['board']): VisionTrashPayload['board'] => ({...board, layers:board.layers.map(layer=>({...layer})), ...(board.groups ? {groups:board.groups.map(g=>({...g,layerIds:[...g.layerIds]}))} : {})})
export function captureReminder(state: Planner, id: string): ReminderTrashPayload {
  const row = state.reminders.find(r=>r.id===id)
  if(!row) throw Error('This reminder no longer exists.')
  const reminder={...row}
  state.reminders=state.reminders.filter(r=>r.id!==id)
  return {kind:'reminder',reminder}
}
export function restoreReminder(state: Planner,{reminder}:ReminderTrashPayload) {
  if(state.reminders.some(r=>r.id===reminder.id)) throw Error('A reminder already uses this ID.')
  state.reminders.push({...reminder})
}
export function captureEvent(state: Planner, id: string): EventTrashPayload {
  const row=state.events.find(r=>r.id===id)
  if(!row) throw Error('This event no longer exists.')
  if (row.trashExclusions?.length) throw Error('Restore or permanently remove this series’ deleted occurrences in Settings before deleting the series.')
  const event=cloneEvent(row)
  state.events=state.events.filter(r=>r.id!==id)
  return {kind:'event',event}
}
export function restoreEvent(state: Planner,{event}:EventTrashPayload) {
  if(state.events.some(r=>r.id===event.id)) throw Error('An event already uses this ID.')
  state.events.push(cloneEvent(event))
}
export function captureVisionBoard(state: Planner, id: string): VisionTrashPayload {
  const row=state.visionBoards.find(r=>r.id===id)
  if(!row) throw Error('This board no longer exists.')
  const board=cloneBoard(row)
  state.visionBoards=state.visionBoards.filter(r=>r.id!==id)
  return {kind:'vision-board',board}
}
export function restoreVisionBoard(state: Planner,{board}:VisionTrashPayload) {
  if(state.visionBoards.some(r=>r.id===board.id)) throw Error('A board already uses this ID.')
  const assets=new Set(state.assets.map(a=>a.id))
  if(board.layers.some(layer=>layer.asset&&!assets.has(layer.asset))) throw Error('A board image is missing. The board was not restored.')
  state.visionBoards.push(cloneBoard(board))
}
