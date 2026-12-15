import { isNumericTracker } from '../../db/health'
import type { Planner } from '../../db/schema'
import type { CheckItem, ProgressCategory } from '../home/day'
import { supplementScheduled, trackerCountsOn, trackerDay, workoutProgress } from './domain'

// Count each tracker target, scheduled supplement and explicitly started workout once.
// New trackers count from their selected start date; actual historical logs always count.
export function healthProgressItems(state: Planner, date: string): (CheckItem & { category: ProgressCategory })[] {
  return [
    ...state.advancedTrackers.filter(isNumericTracker).filter(t => trackerCountsOn(t, date)).map(t => {
      const log = trackerDay(t, date)
      return { title: t.title, category: 'Trackers' as const, completed: log.value >= log.target }
    }),
    ...state.supplements.filter(s => supplementScheduled(s, date) || s.logs.some(l => l.date === date)).map(s => ({
      title: s.title, category: 'Supplements' as const, completed: s.logs.some(l => l.date === date),
    })),
    ...state.workoutSessions.filter(s => s.date === date).map(s => {
      const progress = workoutProgress(s)
      return { title: s.title, category: 'Fitness' as const, completed: progress.total > 0 && progress.done === progress.total }
    }),
  ]
}
