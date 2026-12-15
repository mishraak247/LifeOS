import { expect, it } from 'vitest'
import { newBoard, newLayer, setGrouping, transformGroup } from './domain'

function sample(){
  const a={...newLayer('photo',0,crypto.randomUUID()),x:400,y:300,width:60,height:40,rotation:20}
  const b={...newLayer('note',1),x:485,y:400,width:60,height:40,rotation:-20}
  const spare=newLayer('pin',2)
  const board=setGrouping({...newBoard(),layers:[a,b,spare]},[a.id,b.id])
  return {board,a,b,spare,id:board.groups![0]!.id}
}
it('scales uniformly and preserves members, asset IDs, layer order and other layers',()=>{
  const {board,id,a,b,spare}=sample(),out=transformGroup(board,id,1.2,0)
  expect(out.groups).toBe(board.groups)
  expect(out.layers[0]).toMatchObject({width:72,height:48,id:a.id,asset:a.asset,rotation:20})
  expect(out.layers[1]).toMatchObject({width:72,height:48,id:b.id,rotation:-20})
  expect(out.layers[1]!.x-out.layers[0]!.x).toBeCloseTo(102,0)
  expect(out.layers[1]!.y-out.layers[0]!.y).toBeCloseTo(120,0)
  expect(out.layers[2]).toBe(spare)
  expect(board.layers[0]).toBe(a)
})
it('rotates anchors rigidly about the group pivot and keeps dimensions',()=>{
  const {board,id,a,b}=sample(),out=transformGroup(board,id,1,90)
  expect(out.layers[0]).toMatchObject({width:60,height:40,rotation:110,asset:a.asset})
  expect(out.layers[1]).toMatchObject({width:60,height:40,rotation:70})
  expect(out.layers[1]!.x-out.layers[0]!.x).toBe(-(b.y-a.y))
  expect(out.layers[1]!.y-out.layers[0]!.y).toBe(b.x-a.x)
})
it('rejects invalid/tiny/overflowing changes atomically',()=>{
  const {board,id,a,b}=sample()
  expect(()=>transformGroup(board,'unknown',1,15)).toThrow(/saved group/)
  expect(()=>transformGroup(board,id,NaN,15)).toThrow(/Invalid/)
  expect(()=>transformGroup(board,id,.1,0)).toThrow(/too small/)
  const corner={...board,layers:[{...a,x:0,y:0},{...b,x:65,y:0},board.layers[2]!]}
  expect(()=>transformGroup(corner,id,1.1,0)).toThrow(/outside/)
  expect(corner.layers[0]!.x).toBe(0)
})
