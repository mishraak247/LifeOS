import type { Item } from './living'
import type { Habit, Planner, Product } from './schema'

type ProductPlanner = Pick<Planner,'products'|'items'|'habits'|'assets'>
export type ProductTrashPayload = {kind:'product'; product:Product; items:Item[]; habits:Habit[]}
const limit=2000
function unlinkItem(i:Item){const next={...i};delete next.productId;return next}
function unlinkHabit(h:Habit,id:string){
  const next={...h}
  if(h.stepLinks)next.stepLinks=h.stepLinks.filter(x=>x.product!==id)
  if(h.products)next.products=h.products.filter(x=>x!==id)
  return next
}
function stable(value:unknown):string{
  return JSON.stringify(value,(_key,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v)
}
export function captureProduct(state:ProductPlanner,id:string):ProductTrashPayload{
  const product=state.products.find(p=>p.id===id)
  if(!product)throw Error('This product no longer exists.')
  const items=state.items.filter(i=>i.productId===id)
  const habits=state.habits.filter(h=>h.products?.includes(id)||h.stepLinks?.some(x=>x.product===id))
  if(items.length>limit||habits.length>limit)throw Error('This product has too many linked records for safe recovery. No changes were made.')
  const habitIds=new Set(habits.map(h=>h.id))
  state.items=state.items.map(i=>i.productId===id?unlinkItem(i):i)
  state.habits=state.habits.map(h=>habitIds.has(h.id)?unlinkHabit(h,id):h)
  state.products=state.products.filter(p=>p.id!==id)
  return {kind:'product',product,items,habits}
}
export function restoreProduct(state:ProductPlanner,p:ProductTrashPayload){
  const {id,photo}=p.product
  if(state.products.some(x=>x.id===id))throw Error('A product with this ID already exists. No records were changed.')
  if(photo&&!state.assets.some(a=>a.id===photo))throw Error('The product photo is no longer available.')
  const items=new Map(p.items.map(i=>[i.id,i])),habits=new Map(p.habits.map(h=>[h.id,h]))
  const occupied=new Set(state.items.filter(i=>i.productId===id||i.sources.includes(id)).map(i=>i.listId))
  state.items=state.items.map(i=>{
    const old=items.get(i.id)
    if(old?.productId!==id||occupied.has(i.listId)||stable(i)!==stable(unlinkItem(old)))return i
    occupied.add(i.listId)
    return {...i,productId:id}
  })
  state.habits=state.habits.map(h=>{
    const old=habits.get(h.id)
    if(!old||stable(h)!==stable(unlinkHabit(old,id)))return h
    if(old.stepLinks?.some(x=>x.product===id&&!h.steps.includes(x.step)))return h
    const next={...h}
    if(old.products)next.products=old.products
    if(old.stepLinks)next.stepLinks=old.stepLinks
    return next
  })
  state.products=[...state.products,p.product]
}
