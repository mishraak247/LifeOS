import { dayKey, sevenDays } from '../../lib/date'
import { emptyPlan, type DayPlan, type PlanForDay } from './day'

// Presentation fixtures only. No browser storage, random generation or network.
const examples: readonly DayPlan[] = [
  {
    events: [
      { title: 'Design review', hour: 9, minute: 30 },
      { title: 'Lunch with Sam', hour: 12, minute: 0 },
      { title: 'Pottery class', hour: 17, minute: 30 },
    ],
    tasks: [
      { title: 'Send project outline', completed: true },
      { title: 'Pick up library books', completed: false },
      { title: 'Plan weekend trip', completed: false },
    ],
    care: [
      { title: 'Morning stretch', completed: true },
      { title: 'Take a walk', completed: true },
      { title: 'Read for 20 minutes', completed: false },
    ],
  },
  {
    events: [{ title: 'Coffee with Maya', hour: 10, minute: 0 }],
    tasks: [{ title: 'Water the plants', completed: false }],
    care: [{ title: 'Evening walk', completed: false }],
  },
  { ...emptyPlan, tasks: [{ title: 'Collect prints', completed: false }] },
  emptyPlan,
  { ...emptyPlan, events: [{ title: 'Book club', hour: 18, minute: 30 }] },
  { ...emptyPlan, care: [{ title: 'Yoga', completed: false }] },
  { ...emptyPlan, tasks: [{ title: 'Plan meals', completed: false }] },
]

export function sampleWeek(start: Date | null): PlanForDay {
  const plans = new Map<string, DayPlan>()
  if (start) {
    sevenDays(start).forEach((day, i) => plans.set(dayKey(day), examples[i] ?? emptyPlan))
  }
  return (day) => plans.get(dayKey(day)) ?? emptyPlan
}
