import { z } from 'zod'
import { parseDay } from '../lib/date'
const date = z.string().refine(v => !!parseDay(v))
const unique = (ids: string[]) => new Set(ids).size === ids.length
const milestone = z.strictObject({ id: z.uuid(), title: z.string().trim().min(1).max(160), date: z.union([date, z.literal('')]), done: z.boolean() })
export const goalSchema = z.strictObject({
  id: z.uuid(), title: z.string().trim().min(1).max(160), description: z.string().max(5000),
  category: z.string().trim().max(40), start: date, deadline: z.union([date, z.literal('')]),
  status: z.enum(['Active', 'On hold', 'Completed', 'Archived']),
  milestones: z.array(milestone).max(100).refine(v => unique(v.map(m => m.id))),
  taskIds: z.array(z.uuid()).max(100).refine(unique), habitIds: z.array(z.uuid()).max(100).refine(unique),
}).refine(g => !g.deadline || g.deadline >= g.start)
export type Goal = z.infer<typeof goalSchema>
export const goals = { goals: z.array(goalSchema).max(1000).refine(v => unique(v.map(g => g.id))) }
// Links are optional historical associations, not ownership. Deleted targets remain visibly unavailable.
