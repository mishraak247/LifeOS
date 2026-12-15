import { expect, it } from 'vitest'
import { blank, unexpiredPlanner, validate } from './schema'
import type { Habit, Product } from './schema'
import { references, type Item } from './living'
import { moveToTrash, permanentlyRemove, restoreTrash } from './trash'
import { retentionMs } from './trash-lifecycle'
const uid=()=>crypto.randomUUID()
function sample(){
  const s=blank(),product:Product={id:uid(),title:'Soap',category:'Care',quantity:4,buy:false,notes:'',photo:''}
  const list={id:uid(),title:'Shopping',date:'2026-12-15',notes:'',archived:false}
  const item:Item={id:uid(),listId:list.id,title:'Soap',quantity:1,unit:'',category:'Care',notes:'',price:'',bought:false,stocked:false,sources:[],productId:product.id}
  const habit:Habit={id:uid(),title:'Morning hygiene',kind:'Morning',time:'',category:'Care',archived:false,steps:['Wash'],products:[product.id],stepLinks:[{step:'Wash',product:product.id}],rules:[{from:'2026-12-15',days:[0],paused:false}]}
  s.products=[product];s.items=[item];s.habits=[habit];s.lists=[list]
  return {s,product,item,habit}
}
it('recovers unchanged shopping and routine references without replaying stock',()=>{
  const {s,product,item,habit}=sample(),id=uid()
  moveToTrash(s,{kind:'product',id:product.id},id,1)
  expect(s.items[0]!.productId).toBeUndefined()
  expect(s.habits[0]!.stepLinks).toEqual([])
  expect(s.habits[0]!.products).toEqual([])
  restoreTrash(s,id,2)
  expect(s.products).toEqual([product])
  expect(s.products[0]!.quantity).toBe(4)
  expect(s.items[0]).toEqual(item)
  expect(s.habits[0]).toEqual(habit)
  expect(()=>validate(s)).not.toThrow()
})
it('does not rewrite edited items, routine steps, or replacement product links',()=>{
  const {s,product}=sample(),id=uid(),next=uid()
  moveToTrash(s,{kind:'product',id:product.id},id,1)
  s.products.push({...product,id:next,quantity:9})
  s.items[0]!.productId=next
  s.habits[0]!.products=[next]
  s.habits[0]!.stepLinks=[{step:'Wash',product:next}]
  restoreTrash(s,id,2)
  expect(s.items[0]!.productId).toBe(next)
  expect(s.habits[0]!.products).toEqual([next])
  expect(s.habits[0]!.stepLinks).toEqual([{step:'Wash',product:next}])
  expect(s.products.map(p=>p.quantity)).toEqual([9,4])
})
it('keeps the photo until Trash expiry or permanent deletion',()=>{
  const {s,product}=sample(),id=uid(),photo=uid()
  product.photo=photo
  s.assets=[{id:photo,blob:new Blob([Uint8Array.from([255,216,255])],{type:'image/jpeg'})}]
  moveToTrash(s,{kind:'product',id:product.id},id,10)
  expect(references(s).has(photo)).toBe(true)
  expect(unexpiredPlanner(s,retentionMs+9).assets).toHaveLength(1)
  expect(unexpiredPlanner(s,retentionMs+10).assets).toHaveLength(0)
  permanentlyRemove(s,id)
  expect(references(s).has(photo)).toBe(false)
})
