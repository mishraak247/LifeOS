import type { Item, Meal, Recipe } from './living'
import type { Planner } from './schema'

type FoodPlanner = Pick<Planner,'recipes'|'meals'|'items'|'assets'>
export type FoodTrashPayload =
  | { kind:'meal'; meal:Meal }
  | { kind:'recipe'; recipe:Recipe; meals:Meal[]; items:Item[] }

const rowLimit=2000
function noRecipe(m:Meal):Meal {
  const copy={...m};delete copy.recipeId;return copy
}
function noIngredients(i:Item,removed:Set<string>):Item {
  return {...i,sources:i.sources.filter(k=>!removed.has(k))}
}
function stable(row:Meal|Item){
  return JSON.stringify(Object.fromEntries(Object.entries(row).sort(([a],[b])=>a.localeCompare(b))))
}
function requireRecord<T>(v:T|undefined,message:string):T {if(!v)throw Error(message);return v}

export function captureMeal(state:FoodPlanner,id:string):FoodTrashPayload {
  const meal=requireRecord(state.meals.find(m=>m.id===id),'This meal no longer exists.')
  state.meals=state.meals.filter(m=>m.id!==id)
  return {kind:'meal',meal}
}
export function captureRecipe(state:FoodPlanner,id:string):FoodTrashPayload {
  const recipe=requireRecord(state.recipes.find(r=>r.id===id),'This recipe no longer exists.')
  const ingredients=new Set(recipe.ingredients.map(i=>i.id))
  const meals=state.meals.filter(m=>m.recipeId===id)
  const items=state.items.filter(i=>i.sources.some(k=>ingredients.has(k)))
  if(meals.length>rowLimit||items.length>rowLimit)throw Error('This recipe has too many linked records for safe recovery. No changes were made.')
  state.meals=state.meals.map(m=>m.recipeId===id?noRecipe(m):m)
  state.items=state.items.map(i=>i.sources.some(k=>ingredients.has(k))?noIngredients(i,ingredients):i)
  state.recipes=state.recipes.filter(r=>r.id!==id)
  return {kind:'recipe',recipe,meals,items}
}
export function restoreFood(state:FoodPlanner,p:FoodTrashPayload){
  if(p.kind==='meal'){
    if(state.meals.some(m=>m.id===p.meal.id))throw Error('A meal with this ID already exists. No records were changed.')
    const recipeExists=!p.meal.recipeId||state.recipes.some(r=>r.id===p.meal.recipeId)
    state.meals=[...state.meals,recipeExists?p.meal:noRecipe(p.meal)]
    return
  }
  const original=new Set(p.recipe.ingredients.map(i=>i.id))
  if(original.size!==p.recipe.ingredients.length||
    state.recipes.some(r=>r.id===p.recipe.id||r.ingredients.some(i=>original.has(i.id))))throw Error('The recipe or one of its ingredients already exists.')
  if(p.recipe.photo&&!state.assets.some(a=>a.id===p.recipe.photo))throw Error('The recipe photo is no longer available.')
  const meals=new Map(p.meals.map(m=>[m.id,m])),items=new Map(p.items.map(i=>[i.id,i]))
  const occupied=new Set(state.items.flatMap(i=>[...i.sources,...(i.productId?[i.productId]:[])].map(k=>i.listId+k)))
  state.meals=state.meals.map(m=>{
    const prior=meals.get(m.id)
    return prior&&prior.recipeId===p.recipe.id&&stable(noRecipe(prior))===stable(m)?{...m,recipeId:p.recipe.id}:m
  })
  state.items=state.items.map(i=>{
    const prior=items.get(i.id)
    if(!prior||stable(noIngredients(prior,original))!==stable(i))return i
    const relink=prior.sources.filter(k=>original.has(k))
    if(!relink.length||new Set(relink).size!==relink.length||relink.some(s=>occupied.has(i.listId+s)))return i
    relink.forEach(s=>occupied.add(i.listId+s))
    return {...i,sources:[...prior.sources]}
  })
  state.recipes=[...state.recipes,p.recipe]
}
