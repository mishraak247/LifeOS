export interface EventItem {
  title: string
  hour: number
  minute: number
}

export type ProgressCategory = 'Schedule' | 'Tasks' | 'Work' | 'Self-care' | 'Trackers' | 'Habits' | 'Supplements' | 'Fitness'

export interface CheckItem {
  category?: ProgressCategory
  title: string
  completed: boolean
}

export interface DayPlan {
  events: readonly EventItem[]
  tasks: readonly CheckItem[]
  care: readonly CheckItem[]
  health?: readonly CheckItem[]
}

export type PlanForDay = (day: Date) => DayPlan
export const emptyPlan: DayPlan = { events: [], tasks: [], care: [] }

export function progressItems(plan: DayPlan) {
  return [
    ...plan.tasks.map(item => ({ ...item, category: item.category ?? 'Tasks' as const })),
    ...plan.care.map(item => ({ ...item, category: item.category ?? 'Self-care' as const })),
    ...(plan.health ?? []),
  ]
}

export function progressBreakdown(plan: DayPlan) {
  const categories: ProgressCategory[] = ['Schedule', 'Tasks', 'Work', 'Self-care', 'Trackers', 'Habits', 'Supplements', 'Fitness']
  const items = progressItems(plan)
  return categories.map(category => {
    const rows = items.filter(item => item.category === category)
    return { category, done: rows.filter(item => item.completed).length, total: rows.length }
  }).filter(row => row.total > 0)
}

export function progressFor(plan: DayPlan) {
  const eligible = progressItems(plan)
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
