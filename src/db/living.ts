import { drawingSchema } from './productivity'
import { z } from 'zod'
import type { JSONContent } from '@tiptap/core'
import { parseDay } from '../lib/date'
import { checkDocument } from './document'
import type { Planner } from './schema'
const id = z.uuid(),
  title = z.string().trim().min(1).max(160),
  date = z.string().refine((d) => !!parseDay(d)),
  notes = z.string().max(10000),
  quantity = z.number().positive().max(1e9),
  unit = z.string().trim().max(40),
  servings = z.int().positive().max(10000),
  photo = z.union([id, z.literal('')])
const list = z.strictObject({ id, title, date, notes, archived: z.boolean() })
const ingredient = z.strictObject({ id, title, quantity, unit })
const item = ingredient.extend({
  listId: id,
  category: title,
  notes,
  price: z.string().regex(/^$|^\d{1,10}(\.\d{1,2})?$/),
  bought: z.boolean(),
  productId: id.optional(),
  sources: z.array(id),
  stocked: z.boolean(),
})
const recipe = z.strictObject({
  id,
  title,
  notes,
  ingredients: z.array(ingredient).max(500),
  instructions: notes,
  servings,
  prep: z.int().nonnegative(),
  cook: z.int().nonnegative(),
  category: title,
  tags: notes,
  favorite: z.boolean(),
  photo,
})
const meal = z.strictObject({
  id,
  title,
  date,
  slot: title,
  notes,
  servings: servings.optional(),
  recipeId: id.optional(),
})
const folder = z.strictObject({ id, title, parent: id.optional() })
const note = z.strictObject({
  id,
  title: z.string().max(160),
  drawing: drawingSchema.optional(),
  day: date.optional(),
  doc: z.custom<JSONContent>((v) => !!v && typeof v === 'object'),
  updated: z.iso.datetime(),
  tags: notes,
  pinned: z.boolean(),
  favorite: z.boolean(),
  trash: z.boolean(),
  folder: id.optional(),
  task: id.optional(),
  project: id.optional(),
})
const asset = z.strictObject({
  id,
  blob: z.custom<Blob>(
    (b) => b instanceof Blob && ['image/jpeg', 'image/png'].includes(b.type) && b.size > 0 && b.size <= 10485760,
  ),
})
export type ShoppingList = z.infer<typeof list>
export type Item = z.infer<typeof item>
export type Meal = z.infer<typeof meal>
export type Recipe = z.infer<typeof recipe>
export type Note = z.infer<typeof note>
export type Asset = z.infer<typeof asset>
export const living = {
  lists: z.array(list).max(5000),
  items: z.array(item).max(50000),
  recipes: z.array(recipe).max(5000),
  meals: z.array(meal).max(50000),
  folders: z.array(folder).max(5000),
  notes: z.array(note).max(20000),
  assets: z.array(asset).max(5000),
}
export const emptyLiving = () => ({
  lists: [],
  items: [],
  recipes: [],
  meals: [],
  folders: [],
  notes: [],
  assets: [],
})
const documents = new WeakMap<JSONContent, ReturnType<typeof checkDocument>>()
export function inspect(doc: JSONContent) {
  const cached = documents.get(doc)
  if (cached) return cached
  const info = checkDocument(doc)
  if (Object.isFrozen(doc)) documents.set(doc, info)
  return info
}
export function references(s: Planner) {
  return new Set(
    [...s.products, ...s.recipes]
      .map((p) => p.photo)
      .filter(Boolean)
      .concat(s.notes.flatMap((n) => inspect(n.doc).images), s.settings.avatar ? [s.settings.avatar] : [], s.visionBoards.flatMap(b => b.layers.flatMap(l => l.asset ? [l.asset] : [])),
        s.trash.flatMap(({payload:p}) => p.kind === 'vision-board' ? p.board.layers.flatMap(l=>l.asset?[l.asset]:[]) : p.kind === 'recipe' && p.recipe.photo ? [p.recipe.photo] : p.kind === 'product' && p.product.photo ? [p.product.photo] : [])),
  )
}
function ids(rows: { id: string }[]) {
  const result = new Set(rows.map((r) => r.id))
  if (result.size !== rows.length) throw Error('Duplicate record.')
  return result
}
export function checkLiving(s: Planner) {
  const lists = ids(s.lists),
    recipes = ids(s.recipes),
    assets = ids(s.assets),
    tasks = ids(s.tasks),
    projects = ids(s.projects),
    products = ids(s.products),
    folders = new Map(s.folders.map((f) => [f.id, f.parent]))
  ids(s.folders)
  ids(s.notes)
  ids(s.items)
  ids(s.meals)
  const ingredients = ids(s.recipes.flatMap((r) => r.ingredients))
  for (const key of references(s)) if (!assets.has(key)) throw Error('Missing local image.')
  for (const f of s.folders) {
    let p = f.parent,
      depth = 0
    while (p) {
      if (!folders.has(p) || p === f.id || ++depth > 32) throw Error('Invalid folder tree.')
      p = folders.get(p)
    }
  }
  for (const n of s.notes)
    if (
      (n.folder && !folders.has(n.folder)) ||
      (n.task && !tasks.has(n.task)) ||
      (n.project && !projects.has(n.project))
    )
      throw Error('Missing note link.')
  for (const m of s.meals) if (m.recipeId && !recipes.has(m.recipeId)) throw Error('Unknown recipe.')
  const seen = new Set<string>()
  for (const i of s.items) {
    if (
      !lists.has(i.listId) ||
      (i.productId && !products.has(i.productId)) ||
      i.sources.some((k) => !ingredients.has(k))
    )
      throw Error('Invalid grocery item.')
    for (const k of [...i.sources, ...(i.productId ? [i.productId] : [])]) {
      const key = i.listId + k
      if (seen.has(key)) throw Error('Already added to this list.')
      seen.add(key)
    }
  }
}
