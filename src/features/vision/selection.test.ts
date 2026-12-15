import { expect,it } from 'vitest'
import { moveSelection,newLayer } from './domain'
it('moves selected objects by one bounded delta, preserving spacing',()=>{
  const a={...newLayer('note',0),x:10,y:50},b={...newLayer('text',1),x:200,y:100},c=newLayer('pin',2)
  const moved=moveSelection([a,b,c],[a.id,b.id],-100,25)
  expect(moved[0]).toMatchObject({x:0,y:75});expect(moved[1]).toMatchObject({x:190,y:125});expect(moved[2]).toBe(c)
  expect(a.x).toBe(10)
})
