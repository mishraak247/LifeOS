import { expect, it } from 'vitest'
import { blank, unexpiredPlanner, validate } from './schema'
import { references, type Item, type Meal, type Recipe } from './living'
import { moveToTrash, permanentlyRemove, restoreTrash } from './trash'
import { retentionMs } from './trash-lifecycle'

const uid=()=>crypto.randomUUID()
function sample(photo=''){
  const s=blank(),recipe:Recipe={id:uid(),title:'Soup',ingredients:[{id:uid(),title:'Carrot',quantity:1,unit:''}],instructions:'',notes:'',category:'Dinner',photo,prep:0,cook:0,servings:1,tags:'',favorite:false}
  const meal:Meal={id:uid(),title:'Soup',slot:'Dinner',date:'2026-12-15',notes:'',recipeId:recipe.id}
  const list={id:uid(),title:'Shopping',date:meal.date,notes:'',archived:false}
  const item:Item={...recipe.ingredients[0]!,id:uid(),listId:list.id,category:'Produce',notes:'',price:'',bought:false,stocked:false,sources:[recipe.ingredients[0]!.id]}
  s.lists=[list];s.recipes=[recipe];s.meals=[meal,{...meal,id:uid()}];s.items=[item]
  return {s,recipe,meal,item}
}
it('restores separate dishes sharing a slot without duplicate IDs',()=>{
  const {s,meal}=sample(),id=uid()
  moveToTrash(s,{kind:'meal',id:meal.id},id,1);expect(s.meals).toHaveLength(1)
  restoreTrash(s,id,2);expect(s.meals).toHaveLength(2)
  expect(s.meals.at(-1)).toEqual(meal);expect(()=>validate(s)).not.toThrow()
})
it('relates only unchanged rows after recipe Trash',()=>{
  const {s,recipe,item}=sample(),id=uid()
  moveToTrash(s,{kind:'recipe',id:recipe.id},id,1)
  expect(s.items[0]!.sources).toEqual([])
  expect(s.meals.some(m=>m.recipeId)).toBe(false)
  s.meals[1]!.notes='Edited since deletion.'
  restoreTrash(s,id,2)
  expect(s.items[0]!.sources).toEqual(item.sources)
  expect(s.meals[0]!.recipeId).toBe(recipe.id);expect(s.meals[1]!.recipeId).toBeUndefined()
  expect(()=>validate(s)).not.toThrow()
})
it('does not overwrite edited grocery records and restores meals without missing recipes',()=>{
  const {s,recipe,meal}=sample(),id=uid(),m=uid()
  moveToTrash(s,{kind:'meal',id:meal.id},m,1)
  moveToTrash(s,{kind:'recipe',id:recipe.id},id,2)
  restoreTrash(s,m,3);expect(s.meals.at(-1)?.recipeId).toBeUndefined()
  s.items[0]!.bought=true
  restoreTrash(s,id,4)
  expect(s.items[0]!.sources).toEqual([])
  expect(s.items[0]!.bought).toBe(true)
})
it('retains photo references while recoverable, releases on purge and at expiry',()=>{
  const photo=uid(),{s,recipe}=sample(photo),id=uid(),second=uid()
  s.assets=[{id:photo,blob:new Blob([Uint8Array.from([255,216,255])],{type:'image/jpeg'})}]
  moveToTrash(s,{kind:'recipe',id:recipe.id},id,10)
  expect(references(s).has(photo)).toBe(true)
  expect(unexpiredPlanner(s,retentionMs+9).assets).toHaveLength(1)
  expect(unexpiredPlanner(s,retentionMs+10).assets).toHaveLength(0)
  restoreTrash(s,id,11);expect(s.recipes[0]?.photo).toBe(photo)
  moveToTrash(s,{kind:'recipe',id:recipe.id},second,12)
  permanentlyRemove(s,second)
  expect(references(s).has(photo)).toBe(false)
})
