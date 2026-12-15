import type { Planner } from '../../db/schema'
import type { Item, Recipe, Meal, ShoppingList } from '../../db/living'
import { shift } from '../modules'
const id = () => crypto.randomUUID()
export const makeList = (date: string): ShoppingList => ({
  id: id(),
  date,
  title: 'Shopping trip',
  archived: false,
  notes: '',
})
export const makeItem = (listId: string): Item => ({
  id: id(),
  listId,
  title: '',
  quantity: 1,
  unit: '',
  category: 'Pantry',
  notes: '',
  price: '',
  bought: false,
  stocked: false,
  sources: [],
})
export const makeRecipe = (): Recipe => ({
  id: id(),
  title: '',
  category: 'Main',
  notes: '',
  prep: 0,
  cook: 0,
  servings: 2,
  instructions: '',
  ingredients: [],
  tags: '',
  favorite: false,
  photo: '',
})
export const makeMeal = (date: string, slot: string): Meal => ({
  id: id(),
  date,
  slot,
  title: '',
  notes: '',
})
export function addProducts(s: Planner, listId: string) {
  const already = new Set(s.items.filter((i) => i.listId === listId).map((i) => i.productId))
  for (const p of s.products)
    if (p.buy && !already.has(p.id))
      s.items.push({
        ...makeItem(listId),
        title: p.title,
        category: p.category,
        productId: p.id,
      })
}
export const normalize = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ')
export function scaled(amount: number, servings: number, base: number) {
  return Number(((amount * servings) / base).toPrecision(10))
}
export function addRecipe(s: Planner, listId: string, recipe: Recipe, servings: number) {
  const rows = s.items.filter((i) => i.listId === listId)
  const used = new Set(rows.flatMap((i) => i.sources))
  for (const x of recipe.ingredients) {
    if (used.has(x.id)) continue
    const quantity = scaled(x.quantity, servings, recipe.servings)
    // Never guess conversions or change a purchased or manually priced line.
    const match = rows.find(
      (i) =>
        !i.productId &&
        !i.bought &&
        !i.price &&
        i.sources.length &&
        normalize(i.title) === normalize(x.title) &&
        i.unit.trim() === x.unit.trim(),
    )
    if (match) {
      match.quantity = Number((match.quantity + quantity).toPrecision(12))
      match.sources.push(x.id)
    } else {
      const item = {
        ...makeItem(listId),
        title: x.title,
        unit: x.unit,
        quantity,
        sources: [x.id],
      }
      s.items.push(item)
      rows.push(item)
    }
  }
}
export function unlinkIngredients(s: Planner, removed: string[]) {
  const ids = new Set(removed)
  for (const i of s.items)
    if (i.sources.some((k) => ids.has(k))) i.sources = i.sources.filter((k) => !ids.has(k))
}
export const mealSlotKey = (date: string, slot: string) => JSON.stringify([date, normalize(slot)])
export function copyDays(s: Planner, days: string[], offset: number, replace: boolean) {
  if (!offset) return
  const dates = new Set(days)
  const occupied = new Set(s.meals.map((m) => mealSlotKey(m.date, m.slot)))
  const source = s.meals.filter((m) => dates.has(m.date))
  const copies = source.flatMap((m) => {
    const date = shift(m.date, offset)
    if (!replace && occupied.has(mealSlotKey(date, m.slot))) return []
    return [{ ...m, id: id(), date }]
  })
  if (replace) {
    const destinations = new Set(copies.map((m) => mealSlotKey(m.date, m.slot)))
    s.meals = s.meals.filter((m) => !destinations.has(mealSlotKey(m.date, m.slot)))
  }
  s.meals.push(...copies)
}
