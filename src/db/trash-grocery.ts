import type { Planner } from './schema'
import type { Item, ShoppingList } from './living'
export type GroceryTrashPayload =
  | { kind: 'grocery-list'; list: ShoppingList; items: Item[] }
  | { kind: 'grocery-item'; item: Item }
const copy = (item: Item): Item => ({ ...item, sources: [...item.sources] })
export function captureGroceryList(state: Planner, listId: string): Extract<GroceryTrashPayload, { kind: 'grocery-list' }> {
  const live = state.lists.find(row => row.id === listId)
  if (!live) throw Error('This grocery list no longer exists.')
  const list = { ...live }
  const items = state.items.filter(item => item.listId === listId).map(copy)
  state.lists = state.lists.filter(row => row.id !== listId)
  state.items = state.items.filter(row => row.listId !== listId)
  return { kind: 'grocery-list', list, items }
}
export function captureGroceryItem(state: Planner, itemId: string): Extract<GroceryTrashPayload, { kind: 'grocery-item' }> {
  const live = state.items.find(row => row.id === itemId)
  if (!live) throw Error('This grocery item no longer exists.')
  const item = copy(live)
  state.items = state.items.filter(row => row.id !== itemId)
  return { kind: 'grocery-item', item }
}
export function restoreGrocery(state: Planner, payload: GroceryTrashPayload) {
  const list = payload.kind === 'grocery-list' ? payload.list : undefined
  const items = payload.kind === 'grocery-list' ? payload.items : [payload.item]
  const id = payload.kind === 'grocery-list' ? payload.list.id : payload.item.listId
  const exists = state.lists.some(row => row.id === id)
  if (list && exists) throw Error('A grocery list with this ID already exists.')
  if (!list && !exists) throw Error('Restore the parent grocery list before restoring this item.')
  const ids = new Set(state.items.map(item => item.id))
  const products = new Set(state.products.map(p => p.id))
  const ingredients = new Set(state.recipes.flatMap(r => r.ingredients.map(i => i.id)))
  const sources = (item: Item) => item.productId ? [...item.sources, item.productId] : item.sources
  const occupied = new Set(state.items.filter(item => item.listId === id).flatMap(sources))
  for (const item of items) {
    if (item.listId !== id) throw Error('A grocery item belongs to a different list.')
    if (ids.has(item.id)) throw Error('A grocery item with this ID already exists.')
    ids.add(item.id)
    if (item.productId && !products.has(item.productId)) throw Error('The linked inventory product no longer exists.')
    if (item.sources.some(source => !ingredients.has(source))) throw Error('A linked recipe ingredient no longer exists.')
    for (const source of sources(item)) {
      if (occupied.has(source)) throw Error('This product or recipe ingredient is already on the list.')
      occupied.add(source)
    }
  }
  // Bought/stocked are history; restoring does not change inventory.
  if (list) state.lists.push({ ...list })
  for (const item of items) state.items.push(copy(item))
}
