import type { DragEvent } from 'react'

export const dragType = 'application/x-lifeos-task-date'
export function acceptTaskDateDrag(event: DragEvent) {
  if (!event.dataTransfer.types.includes(dragType)) return false
  event.preventDefault()
  event.dataTransfer.dropEffect = 'move'
  return true
}
export function readTaskDateDrag(event: DragEvent): [string, string] | undefined {
  try {
    const data: unknown = JSON.parse(event.dataTransfer.getData(dragType))
    if (Array.isArray(data) && data.length === 2 && typeof data[0] === 'string' && typeof data[1] === 'string') return [data[0], data[1]]
  } catch { /* Not a task-date drag. */ }
}
