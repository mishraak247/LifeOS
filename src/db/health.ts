import { z } from 'zod'
import { parseDay } from '../lib/date'
const date = z.string().refine(v => !!parseDay(v))
const title = z.string().trim().min(1).max(160)
const unit = z.string().trim().min(1).max(40)
const value = z.number().nonnegative().max(1e9)
const stock = z.int().nonnegative().max(1000000)
const unique = (ids: string[]) => new Set(ids).size === ids.length
const days = z.array(z.int().min(0).max(6)).min(1).max(7).refine(v => new Set(v).size === v.length)
const inactivePeriod = z.strictObject({ from: date, until: date.nullable() }).refine(p => p.until === null || p.until >= p.from)
const trackLog = z.strictObject({ date, value, target: value.positive(), unit })
export const trackerSchema = z.strictObject({ id: z.uuid(), title, unit, target: value.positive(), step: value.positive(), kind: z.enum(['Number','Hydration','Duration']), archived: z.boolean(), start: date.optional(), inactivePeriods: z.array(inactivePeriod).max(20000).optional(), logs: z.array(trackLog).max(20000).refine(v => unique(v.map(x=>x.date))) })
const choice = z.string().trim().min(1).max(40)
export const choiceTrackerSchema = z.strictObject({
  id: z.uuid(), title, kind: z.literal('Choice'), archived: z.boolean(),
  options: z.array(choice).min(2).max(10).refine(values => unique(values.map(v => v.toLowerCase()))),
  logs: z.array(z.strictObject({ date, selection: choice })).max(20000).refine(rows => unique(rows.map(r => r.date))),
})
export type ChoiceTracker = z.infer<typeof choiceTrackerSchema>
export type StoredTracker = AdvancedTracker | ChoiceTracker
export const isNumericTracker = (tracker: StoredTracker): tracker is AdvancedTracker => tracker.kind !== 'Choice'
const doseLog = z.strictObject({date, quantity:stock.positive()})
const refillLog = z.strictObject({ date, quantity: stock.positive(), stockAfter: stock })
  .refine(x => x.stockAfter >= x.quantity)
export const supplementSchema = z.strictObject({ id:z.uuid(), title, unit, stock, quantity:stock.positive(), low:stock, days, start:date, time:z.union([z.literal(''),z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/)]), notes:z.string().max(5000), archived:z.boolean(), refills:z.array(refillLog).max(20000).optional(), logs:z.array(doseLog).max(20000).refine(v=>unique(v.map(x=>x.date))) })
const exercise = z.strictObject({ id:z.uuid(), title, sets:z.int().min(1).max(100), reps:z.int().min(0).max(10000), weight:value, minutes:value.max(1440) })
export const workoutPlanSchema = z.strictObject({id:z.uuid(),title,notes:z.string().max(5000),archived:z.boolean(),exercises:z.array(exercise).min(1).max(100).refine(v=>unique(v.map(x=>x.id)))})
const performedSet = z.strictObject({ reps:z.int().min(0).max(10000),weight:value,minutes:value.max(1440),done:z.boolean() })
const performedExercise = z.strictObject({ id:z.uuid(),title,sets:z.array(performedSet).min(1).max(100) })
export const workoutSessionSchema = z.strictObject({id:z.uuid(),planId:z.uuid(),title,date,notes:z.string().max(5000),exercises:z.array(performedExercise).min(1).max(100).refine(v=>unique(v.map(x=>x.id)))})
export type AdvancedTracker = z.infer<typeof trackerSchema>
export type Supplement = z.infer<typeof supplementSchema>
export type WorkoutPlan = z.infer<typeof workoutPlanSchema>
export type WorkoutSession = z.infer<typeof workoutSessionSchema>
export type Exercise = z.infer<typeof exercise>
export const health = { advancedTrackers:z.array(z.union([trackerSchema,choiceTrackerSchema])).max(1000).refine(v=>unique(v.map(x=>x.id))), supplements:z.array(supplementSchema).max(1000).refine(v=>unique(v.map(x=>x.id))), workoutPlans:z.array(workoutPlanSchema).max(1000).refine(v=>unique(v.map(x=>x.id))), workoutSessions:z.array(workoutSessionSchema).max(20000).refine(v=>unique(v.map(x=>x.id))) }
export const emptyHealth = () => ({ advancedTrackers:[],supplements:[],workoutPlans:[],workoutSessions:[] })
