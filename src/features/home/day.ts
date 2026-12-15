export interface EventItem {
  title: string
  hour: number
  minute: number
}

export interface CheckItem {
  title: string
  completed: boolean
}

export interface DayPlan {
  events: readonly EventItem[]
  tasks: readonly CheckItem[]
  care: readonly CheckItem[]
}

export type PlanForDay = (day: Date) => DayPlan
export const emptyPlan: DayPlan = { events: [], tasks: [], care: [] }

export function progressFor({ tasks, care }: DayPlan) {
  const eligible = [...tasks, ...care]
  const total = eligible.length
  const done = eligible.filter(item => item.completed).length
  return { done, total, percent: total ? Math.round(100 * done / total) : null }
}

export function countItems(plan: DayPlan) {
  return plan.events.length + plan.tasks.length + plan.care.length
}

export function greeting(hour: number) {
  if (hour < 12) return 'Good morning'
  if (hour < 18) return 'Good afternoon'
  return 'Good evening'
}
