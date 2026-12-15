import { z } from 'zod'
import { parseDay } from '../lib/date'
const date = z.string().refine(v => !!parseDay(v))
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/)
const title = z.string().trim().min(1).max(160)
const stamp = z.int().nonnegative().max(8640000000000000)
const seconds = z.int().min(1).max(14400)
const unique = (ids: string[]) => new Set(ids).size === ids.length
export const focusSchema = z.strictObject({
  id: z.uuid(), mode: z.enum(['Focus', 'Short break', 'Long break']), title,
  taskId: z.uuid().optional(),
  duration: seconds, remaining: z.int().min(0).max(14400), started: stamp,
  deadline: stamp.nullable(), ended: stamp.nullable(), status: z.enum(['Running','Paused','Completed','Cancelled']),
}).refine(r => r.remaining <= r.duration && (r.status === 'Running' ? r.deadline !== null && r.ended === null && r.remaining > 0 : r.status === 'Paused' ? r.deadline === null && r.ended === null && r.remaining > 0 : r.deadline === null && r.ended !== null && r.ended >= r.started && (r.status !== 'Completed' || r.remaining === 0)))
export const reminderSchema = z.strictObject({id:z.uuid(),title,date,time,notes:z.string().max(5000),snoozedUntil:stamp.nullable(),completedAt:stamp.nullable()})
export const principleSchema = z.strictObject({id:z.uuid(),title,category:title,description:z.string().max(5000),archived:z.boolean(),checks:z.array(date).max(20000).refine(unique)})
const point = z.tuple([z.number().min(0).max(800),z.number().min(0).max(600)])
const stroke = z.strictObject({id:z.uuid(),color:z.string().regex(/^#[0-9a-fA-F]{6}$/),width:z.number().min(1).max(24),points:z.array(point).min(1).max(1000)})
export const drawingSchema = z.strictObject({paper:z.enum(['Blank','Lined','Grid']),strokes:z.array(stroke).max(300).refine(v=>unique(v.map(s=>s.id)))})
export type FocusRun = z.infer<typeof focusSchema>
export type Reminder = z.infer<typeof reminderSchema>
export type Principle = z.infer<typeof principleSchema>
export type Drawing = z.infer<typeof drawingSchema>
export type Stroke = z.infer<typeof stroke>
export type Point = z.infer<typeof point>
export const productivity = {focusRuns:z.array(focusSchema).max(20000).refine(v=>unique(v.map(r=>r.id)) && v.filter(r=>r.status==='Running'||r.status==='Paused').length<=1), reminders:z.array(reminderSchema).max(20000).refine(v=>unique(v.map(r=>r.id))), principles:z.array(principleSchema).max(5000).refine(v=>unique(v.map(r=>r.id)))}
export const emptyProductivity = () => ({focusRuns:[],reminders:[],principles:[]})
