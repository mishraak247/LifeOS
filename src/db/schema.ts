import { checkOccurrenceTrash } from './trash-occurrence'
import { retentionMs, unexpiredTrash } from './trash-lifecycle'
import { productivity, emptyProductivity, reminderSchema, principleSchema } from './productivity'
import { health, emptyHealth, workoutSessionSchema, workoutPlanSchema, supplementSchema, trackerSchema, choiceTrackerSchema } from './health'
import { goals, goalSchema } from './goals'
import { vision, checkVision } from './vision'
import { money, checkMoney } from './money'
import { checkLiving, emptyLiving, living, references } from './living'
import { encode, migratePhotos, unpack } from './assets'
import { freeze } from 'immer'
import { z } from 'zod'
import { parseDay } from '../lib/date'

const date = z.string().refine((value) => !!parseDay(value))
const time = z.union([z.literal(''), z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/)])
const label = z.string().trim().min(1).max(160)
export const widgets = ['priorities', 'schedule', 'tasks', 'care', 'upcoming'] as const
export type DashboardWidget = (typeof widgets)[number]
const widgetList = z
  .array(z.enum(widgets))
  .max(5)
  .refine((list) => new Set(list).size === list.length)
export const preferences = z.strictObject({
  dayNames: z.array(z.string().max(40)).length(7).optional(),
  name: z.string().trim().max(40),
  theme: z.enum(['Light', 'Dark', 'System', 'By the sun']),
  textSize: z.enum(['Normal', 'Large']).optional(),
  dayStart: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).optional(),
  nightStart: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).optional(),
  avatar: z.uuid().optional(),
  accent: z.enum(['Sage', 'Lavender', 'Peach', 'Butter', 'Orange', 'Blush', 'Sand', 'Blue']),
  weekStart: z.enum(['Monday', 'Sunday', 'Saturday']),
  clock: z.enum(['Automatic', '12 hour', '24 hour']),
  format: z.enum(['Local', 'DD/MM/YYYY', 'MM/DD/YYYY', 'YYYY-MM-DD']),
  start: z.enum(['Home', 'Tasks', 'Upcoming']),
  reduced: z.boolean(),
  hidden: widgetList,
  collapsed: widgetList,
  widgetOrder: widgetList.refine((list) => list.length === widgets.length).optional(),
  pomodoroMinutes: z.strictObject({
    Focus: z.int().min(1).max(240),
    'Short break': z.int().min(1).max(240),
    'Long break': z.int().min(1).max(240),
  }).optional(),
  stopwatch: z.strictObject({
    elapsedMs: z.int().nonnegative(),
    startedAt: z.int().nonnegative().nullable(),
  }).optional(),
})
export type Settings = z.infer<typeof preferences>
export const defaults: Settings = {
  name: '',
  theme: 'System',
  accent: 'Orange',
  weekStart: 'Monday',
  clock: 'Automatic',
  format: 'Local',
  start: 'Home',
  reduced: false,
  hidden: [],
  collapsed: [],
}
export const priorities = ['High', 'Normal', 'Low'] as const
export const frequencies = ['none', 'daily', 'weekdays', 'weekly', 'monthly', 'yearly'] as const
const unique = (items: string[]) => new Set(items).size === items.length
const taskSchema = z
  .strictObject({
    id: z.uuid(),
    projectId: z.uuid().optional(),
    column: label.optional(),
    seriesId: z.uuid().optional(),
    title: label,
    date,
    time,
    order: z.int().nonnegative(),
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime(),
    category: z.string().trim().max(40),
    tags: z.array(z.string().trim().min(1).max(40)).max(30).refine(unique),
    priority: z.enum(priorities),
    notes: z.string().max(5000),
    description: z.string().max(2000),
    subs: z
      .array(z.strictObject({ id: z.uuid(), title: label }))
      .max(100)
      .refine((items) => unique(items.map((it) => it.id))),
    repeat: z.enum(frequencies),
    until: z.union([date, z.literal('')]),
  })
  .refine(
    (t) =>
      (!t.until || (t.repeat !== 'none' && t.until >= t.date)) &&
      (t.repeat !== 'weekdays' || (parseDay(t.date)?.getDay() ?? 0) % 6 !== 0),
  )
export type Task = z.infer<typeof taskSchema>
export function newTask(date: string): Task {
  const now = new Date().toISOString()
  return {
    id: crypto.randomUUID(),
    title: '',
    date,
    time: '',
    category: '',
    tags: [],
    priority: 'Normal',
    notes: '',
    description: '',
    subs: [],
    repeat: 'none',
    until: '',
    order: 0,
    createdAt: now,
    updatedAt: now,
  }
}
const completion = z.strictObject({
  taskId: z.uuid(),
  date,
  completedAt: z.iso.datetime().nullable(),
  checked: z.array(z.uuid()).max(100).refine(unique),
})
export const colors = ['Sage', 'Peach', 'Lavender', 'Butter'] as const
const color = z.enum(colors)
const optionalDate = z.union([date, z.literal('')])
const body = z.string().max(5000)
const project = z
  .strictObject({
    id: z.uuid(),
    title: label,
    color,
    icon: z.enum(['Folder', 'Star', 'Briefcase', 'Leaf']),
    description: body,
    notes: body,
    date,
    deadline: optionalDate,
    status: z.enum(['Planning', 'Active', 'On hold', 'Complete', 'Archived']),
    columns: z
      .array(z.string().trim().min(1).max(40))
      .min(4)
      .max(16)
      .refine(
        (cols) => unique(cols) && ['To do', 'Done', 'Backlog', 'In progress'].every((c) => cols.includes(c)),
      ),
  })
  .refine((p) => !p.deadline || p.deadline >= p.date)
export type Project = z.infer<typeof project>
const eventSchema = z
  .strictObject({
    id: z.uuid(),
    title: label,
    date,
    end: date,
    time,
    finish: time,
    category: label,
    color,
    location: body,
    description: body,
    repeat: z.enum(frequencies),
    until: optionalDate,
    excluded: z.array(date).max(5000).refine(unique),
    trashExclusions: z.array(z.strictObject({ origin: date, entryId: z.uuid() })).max(5000)
      .refine(rows => unique(rows.map(row => row.origin)) && unique(rows.map(row => row.entryId))).optional(),
  })
  .refine(
    (e) =>
      e.end >= e.date &&
      Boolean(e.time) === Boolean(e.finish) &&
      (!e.time || e.end > e.date || e.finish > e.time) &&
      (!e.until || (e.until >= e.date && e.repeat !== 'none')) &&
      (e.repeat !== 'weekdays' || parseDay(e.date)!.getDay() % 6 !== 0) &&
      e.excluded.every((k) => occurs(e, k)),
  )
export type Appointment = z.infer<typeof eventSchema>
const rule = z.strictObject({
  from: date,
  days: z
    .array(z.int().min(0).max(6))
    .max(7)
    .refine((ds) => new Set(ds).size === ds.length),
  paused: z.boolean(),
})
const habit = z.strictObject({
  id: z.uuid(),
  title: label,
  kind: z.enum(['Morning', 'Evening', 'Skincare', 'Haircare', 'Custom', 'Habit', 'Tracker']),
  category: label,
  time,
  notes: body.optional(),
  stepLinks: z
    .array(z.strictObject({ step: label, product: z.uuid() }))
    .max(100)
    .optional(),
  products: z.array(z.uuid()).refine(unique).optional(),
  steps: z.array(label).max(40).refine(unique),
  archived: z.boolean(),
  rules: z
    .array(rule)
    .min(1)
    .max(5000)
    .refine((rs) => rs.every((r, i) => r.days.length && (!i || rs[i - 1]!.from < r.from))),
})
export type Habit = z.infer<typeof habit>
export function scheduled(h: Habit, key: string) {
  const rule = h.rules.findLast((r) => r.from <= key)
  return !!rule && !rule.paused && rule.days.includes(parseDay(key)!.getDay())
}
const check = z.strictObject({
  habitId: z.uuid(),
  date,
  done: z.boolean(),
  steps: z.array(label).max(40).refine(unique).optional(),
  checked: z.array(label).max(40).refine(unique),
})

const legacyProduct = z.strictObject({
  id: z.uuid(),
  title: label,
  category: label,
  quantity: z.int().nonnegative(),
  notes: body,
  buy: z.boolean(),
  photo: z
    .string()
    .max(1500000)
    .regex(/^$|^data:image\/jpeg;base64,[a-zA-Z0-9+/]+=*$/),
})
const product = legacyProduct.extend({
  photo: z.union([z.uuid(), z.literal('')]),
})
export type Product = z.infer<typeof product>
const notebookFolderPayload = z.strictObject({
  kind: z.literal('notebook-folder'), rootId: z.uuid(), folders: living.folders.min(1),
  notes: z.array(z.strictObject({ noteId: z.uuid(), folderId: z.uuid() })).max(20000),
})
const trashPayload = z.discriminatedUnion('kind', [
  z.strictObject({kind:z.literal('habit'), habit, checks:z.array(check).max(200000).refine(rows=>unique(rows.map(row=>row.date)))}).refine(row=>row.checks.every(c=>c.habitId===row.habit.id)),
  z.strictObject({kind:z.literal('tracker'), tracker:z.union([trackerSchema,choiceTrackerSchema])}),
  z.strictObject({kind:z.literal('supplement'), supplement:supplementSchema}),
  z.strictObject({kind:z.literal('workout-plan'), plan:workoutPlanSchema}),
  z.strictObject({kind:z.literal('principle'), principle:principleSchema}),
  z.strictObject({ kind: z.literal('task'), task: taskSchema, logs: z.array(completion).max(200000),
    noteIds: z.array(z.uuid()).max(20000).refine(unique), from: date.optional() }),
  z.strictObject({ kind: z.literal('grocery-list'), list: living.lists.element, items: living.items.max(50000) }),
  z.strictObject({ kind: z.literal('grocery-item'), item: living.items.element }),
  z.strictObject({ kind: z.literal('project'), project,
    taskLinks: z.array(z.strictObject({ id: z.uuid(), column: label.optional() })).max(20000).refine(rows => unique(rows.map(row => row.id))),
    noteIds: z.array(z.uuid()).max(20000).refine(unique) }),
  z.strictObject({ kind: z.literal('notebook-note'), noteId: z.uuid(), title: z.string().max(160) }),
  notebookFolderPayload,
  z.strictObject({kind:z.literal('reminder'), reminder:reminderSchema}),
  z.strictObject({kind:z.literal('event'), event:eventSchema}),
  z.strictObject({ kind: z.literal('event-occurrence'), eventId: z.uuid(), origin: date, title: label,
    schedule: z.strictObject({ date, end: date, time, finish: time, repeat: z.enum(frequencies), until: optionalDate }) }),
  z.strictObject({kind:z.literal('vision-board'), board:vision.visionBoards.element}),
  z.strictObject({kind:z.literal('meal'), meal:living.meals.element}),
  z.strictObject({kind:z.literal('product'), product, items:living.items.element.array().max(2000), habits:habit.array().max(2000)}),
  z.strictObject({kind:z.literal('recipe'), recipe:living.recipes.element, meals:living.meals.element.array().max(2000), items:living.items.element.array().max(2000)}),
  z.strictObject({kind:z.literal('goal'), goal:goalSchema}),
  z.strictObject({kind:z.literal('workout-session'), session:workoutSessionSchema}),
  z.strictObject({ kind: z.literal('money-entry'), entry: money.moneyEntries.element,
    occurrence: z.strictObject({ start: date, monthly: z.boolean(), due: date }).optional() })
    .refine(row => row.occurrence
      ? Boolean(row.entry.billId && row.entry.billMonth) && row.entry.kind === 'expense'
      : row.entry.billId === undefined && row.entry.billMonth === undefined),
  z.strictObject({ kind: z.literal('money-bill'), bill: money.moneyBills.element }),
  z.strictObject({ kind: z.literal('money-budget'), budget: money.moneyBudgets.element }),
])
const trashRecord = z.strictObject({
  id: z.uuid(), deletedAt: z.int().nonnegative(), expiresAt: z.int().nonnegative(), payload: trashPayload,
}).refine(t => t.expiresAt - t.deletedAt === retentionMs)
export type TrashRecord = z.infer<typeof trashRecord>
const stateSchema = z.strictObject({
  trash: z.array(trashRecord).max(20000).refine(rows => unique(rows.map(r => r.id))),
  ...living,
  ...money,
  ...vision,
  ...goals,
  ...health,
  ...productivity,
  products: z.array(product).max(1000),
  events: z.array(eventSchema).max(20000),
  projects: z.array(project).max(5000),
  habits: z.array(habit).max(5000),
  checks: z.array(check).max(200000),
  tasks: z.array(taskSchema).max(20000),
  logs: z.array(completion).max(200000),
  settings: preferences,
})
export type Planner = z.infer<typeof stateSchema>
export const blank = (): Planner => ({
  ...emptyLiving(),
  trash: [],
  ...emptyHealth(),
  ...emptyProductivity(),
  visionBoards: [],
  goals: [],
  moneyEntries: [],
  moneyBills: [],
  moneyBudgets: [],
  products: [],
  events: [],
  projects: [],
  habits: [],
  checks: [],
  tasks: [],
  logs: [],
  settings: structuredClone(defaults),
})

// Gregorian day numbers avoid treating a DST transition as a fractional day.
export function occurs(t: Pick<Task, 'repeat' | 'until' | 'date'>, key: string): boolean {
  if (key < t.date || (t.until && key > t.until)) return false
  if (key === t.date) return true
  switch (t.repeat) {
    case 'daily':
      return true
    case 'weekdays':
      return (parseDay(key)?.getDay() ?? 0) % 6 !== 0
    case 'weekly':
      return (Date.parse(key) - Date.parse(t.date)) % 604800000 === 0
    case 'monthly':
      return t.date.slice(8) === key.slice(8)
    case 'yearly':
      return t.date.slice(5) === key.slice(5)
    default:
      return false
  }
}
export function validate(input: unknown): Planner {
  const state = stateSchema.parse(input)
  return relations(state)
}
function relations(state: Planner) {
  checkLiving(state)
  for (const {payload:p} of state.trash)
    if (p.kind === 'vision-board' && !unique(p.board.layers.map(l=>l.id))) throw Error('Duplicate layer in Vision Trash.')
  const managed = new Set<string>(), notes = new Map(state.notes.map(n => [n.id,n]))
  for (const {payload} of state.trash) {
    if (payload.kind !== 'notebook-note' && payload.kind !== 'notebook-folder') continue
    const ids = payload.kind === 'notebook-note' ? [payload.noteId] : payload.notes.map(n => n.noteId)
    if (payload.kind === 'notebook-folder' && (!unique(payload.folders.map(f => f.id)) ||
      !payload.folders.some(f => f.id === payload.rootId) ||
      payload.notes.some(n => !payload.folders.some(f => f.id === n.folderId))))
      throw Error('Invalid Notebook folder recovery record.')
    for (const id of ids) {
      const n = notes.get(id)
      if (!n?.trash || managed.has(id) || (payload.kind === 'notebook-folder' && n.folder))
        throw Error('Missing or overlapping note in Notebook Trash.')
      managed.add(id)
    }
  }
  checkOccurrenceTrash(state)
  checkMoney(state)
  checkVision(state)
  const products = new Set(state.products.map((p) => p.id))
  if (
    products.size !== state.products.length ||
    state.habits.some(
      (h) =>
        h.stepLinks?.some((x) => !products.has(x.product) || !h.steps.includes(x.step)) ||
        h.products?.some((id) => !products.has(id)),
    )
  )
    throw Error('Invalid product link.')
  const projects = new Map(state.projects.map((p) => [p.id, p]))
  const habits = new Map(state.habits.map((h) => [h.id, h]))
  if (
    projects.size !== state.projects.length ||
    habits.size !== state.habits.length ||
    !unique(state.events.map((e) => e.id)) ||
    !unique(state.checks.map((c) => c.habitId + c.date))
  )
    throw Error('Duplicate planner record.')
  for (const t of state.tasks) {
    if (
      t.projectId
        ? !projects.get(t.projectId)?.columns.includes(t.column ?? 'To do') || t.column === 'Done'
        : !!t.column
    )
      throw Error('Invalid project or column.')
  }
  for (const c of state.checks) {
    const h = habits.get(c.habitId)
    if (!h || !scheduled(h, c.date) || c.checked.some((step) => !(c.steps ?? h.steps).includes(step)))
      throw Error('This schedule would remove a recorded day. Choose a later date.')
  }
  const map = new Map(state.tasks.map((t) => [t.id, t]))
  const seen = new Set<string>()
  if (map.size !== state.tasks.length) throw Error('Duplicate task ID.')
  // Successive edits to one series may never cover the same calendar day.
  const last = new Map<string, string>()
  for (const task of [...state.tasks].sort((a, b) => a.date.localeCompare(b.date))) {
    const series = task.seriesId ?? task.id
    if ((last.get(series) ?? '') >= task.date)
      throw Error('These dates overlap a previous or later part of this series.')
    last.set(series, task.repeat === 'none' ? task.date : task.until || '9999-12-31')
  }
  for (const row of state.logs) {
    const t = map.get(row.taskId),
      key = row.taskId + row.date
    if (
      !t ||
      !occurs(t, row.date) ||
      seen.has(key) ||
      row.checked.some((id) => !t.subs.some((s) => s.id === id))
    )
      throw Error('Invalid or duplicate daily record.')
    seen.add(key)
  }
  return state
}
export const maxBytes = 100 * 1024 * 1024
// Validated immutable snapshots share unchanged collections. Never trust mutable callers or imported JSON.
const trusted = new WeakSet<Planner>()
export function checked(s: Planner, previous?: Planner) {
  if (trusted.has(s)) return s
  const next = previous && trusted.has(previous) ? { ...s } : validate(s)
  if (previous && trusted.has(previous)) {
    for (const key of Object.keys(stateSchema.shape) as (keyof Planner)[])
      if (s[key] !== previous[key]) Object.assign(next, { [key]: stateSchema.shape[key].parse(s[key]) })
    relations(next)
  }
  freeze(next, true)
  trusted.add(next)
  return next
}
export function unexpiredPlanner(s: Planner, now = Date.now()): Planner {
  const trash = unexpiredTrash(s.trash, now)
  if (trash === s.trash) return s
  const expiredIds = new Set(s.trash.filter(row => row.expiresAt <= now && row.payload.kind === 'event-occurrence').map(row => row.id))
  const events = expiredIds.size ? s.events.map(event => {
    if (!event.trashExclusions?.some(marker => expiredIds.has(marker.entryId))) return event
    const next: Appointment = { ...event, trashExclusions: event.trashExclusions.filter(marker => !expiredIds.has(marker.entryId)) }
    if (!next.trashExclusions?.length) delete next.trashExclusions
    return next
  }) : s.events
  const deleted = new Set<string>()
  for (const { payload, expiresAt } of s.trash) if (expiresAt <= now) {
    if (payload.kind === 'notebook-note') deleted.add(payload.noteId)
    if (payload.kind === 'notebook-folder') for (const link of payload.notes) deleted.add(link.noteId)
  }
  if (!deleted.size && !s.trash.some(row=>row.expiresAt<=now && (row.payload.kind==='vision-board'||row.payload.kind==='recipe'||row.payload.kind==='product'))) return { ...s, trash, events }
  const result = { ...s, trash, events, notes: s.notes.filter(n => !n.trash || !deleted.has(n.id)) }
  const needed = references(result)
  return { ...result, assets: result.assets.filter(asset => needed.has(asset.id)) }
}
// Keep v16 exports readable by the previous release unless they use the new Trash kinds.
const extendedTrashKinds: string[] = ['habit','tracker','supplement','workout-plan','principle']
const backupVersion = (s: Planner) => s.trash.some(row=>extendedTrashKinds.includes(row.payload.kind)) ? 17 : 16
export async function exportPlanner(s: Planner) {
  const state = unexpiredPlanner(validate(s))
  const assets = []
  for (const a of state.assets) assets.push({ id: a.id, data: await encode(a.blob) })
  const text = JSON.stringify({ version: backupVersion(state), planner: { ...state, assets } })
  if (new TextEncoder().encode(text).length > maxBytes) throw Error('Backup too large.')
  return text
}
export function serialize(state: Planner) {
  const validated = unexpiredPlanner(validate(state))
  if (validated.assets.length) throw Error('Use exportPlanner for media.')
  const data = JSON.stringify({ version: backupVersion(validated), planner: validated })
  if (new TextEncoder().encode(data).length > maxBytes) throw Error('Backup exceeds 100 MB.')
  return data
}
export function parseBackup(text: string) {
  if (new TextEncoder().encode(text).length > maxBytes) throw Error('Backup exceeds 100 MB.')
  const root = z
    .strictObject({
      version: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5), z.literal(6), z.literal(7), z.literal(8), z.literal(9), z.literal(10), z.literal(11), z.literal(12), z.literal(13), z.literal(14), z.literal(15), z.literal(16), z.literal(17)]),
      planner: z.unknown(),
    })
    .parse(
      JSON.parse(text, (key, value) => {
        if (['__proto__', 'prototype', 'constructor'].includes(key)) throw Error('Unsafe backup key.')
        return value
      }),
    )
  if (root.version === 1) {
    const old = z
      .strictObject({
        tasks: z.array(taskSchema),
        logs: z.array(completion),
        settings: preferences,
      })
      .parse(root.planner)
    return validate({ ...blank(), ...old })
  }
  if (root.version === 2) {
    const { tasks, logs, settings, events, projects, habits, checks } = stateSchema.shape
    const old = z
      .strictObject({
        tasks,
        logs,
        settings,
        events,
        projects,
        habits,
        checks,
        products: z.array(legacyProduct).max(1000),
      })
      .parse(root.planner)
    return validate({
      ...blank(),
      ...old,
      assets: migratePhotos(old.products),
    })
  }
  const planner = z
    .looseObject({
      assets: z.array(z.strictObject({ id: z.uuid(), data: z.string() })).max(5000),
    })
    .parse(root.planner)
  if (root.version < 10 && Object.hasOwn(planner, 'trash')) throw Error('Trash records require backup version 10.')
  const data = validate({
    ...(root.version < 10 ? { trash: [] } : {}),
    ...(root.version < 8 ? emptyProductivity() : {}),
    ...(root.version < 7 ? emptyHealth() : {}),
    ...(root.version === 3 ? { moneyEntries: [], moneyBills: [], moneyBudgets: [] } : {}),
    ...(root.version < 6 ? { goals: [] } : {}),
    ...(root.version < 5 ? { visionBoards: [] } : {}),
    ...planner,
    assets: planner.assets.map((a) => unpack(a.id, a.data)),
  })
  if (root.version < 11 && data.trash.some(({payload:p}) => p.kind === 'project' || p.kind === 'notebook-note' || p.kind === 'notebook-folder'))
    throw Error('Project and Notebook Trash require backup version 11.')
  if (root.version < 12 && data.trash.some(({payload:p}) => p.kind === 'reminder' || p.kind === 'event' || p.kind === 'vision-board'))
    throw Error('Reminder, event and Vision Board Trash require backup version 12.')
  if (root.version < 13 && (data.visionBoards.some(b=>b.groups!==undefined) || data.trash.some(({payload:p})=>p.kind==='vision-board'&&p.board.groups!==undefined)))
    throw Error('Vision Board groups require backup version 13.')
  if (root.version < 14 && data.settings.widgetOrder !== undefined) throw Error('Dashboard widget ordering requires backup version 14.')
  if (root.version < 15 && (data.settings.pomodoroMinutes !== undefined || data.settings.stopwatch !== undefined ||
      data.advancedTrackers.some(t => t.kind === 'Choice') || data.supplements.some(s => s.refills !== undefined) ||
      data.trash.some(row => ['event-occurrence', 'money-entry', 'money-bill', 'money-budget'].includes(row.payload.kind)))) {
    throw Error('Updated Focus, Health, Calendar and Money records require backup version 15.')
  }
  if (root.version < 16 && data.trash.some(row => ['goal', 'workout-session', 'meal', 'recipe', 'product'].includes(row.payload.kind)))
    throw Error('Goal, workout, food and product Trash require backup version 16.')
  if (root.version < 17 && data.trash.some(row=>extendedTrashKinds.includes(row.payload.kind)))
    throw Error('Habit, tracker, supplement, workout plan and rule Trash require backup version 17.')
  return unexpiredPlanner(data)
}
