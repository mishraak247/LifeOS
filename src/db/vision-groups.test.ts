import { expect, it } from 'vitest'
import { blank, parseBackup, serialize, validate } from './schema'
import { copySelection, duplicateBoard, expandedSelection, moveSelection, newBoard, newLayer, pruneGroups, setGrouping } from '../features/vision/domain'
import { PlannerDB } from './repository'
import { planMerge } from '../features/settings/merge'

function sample() {
  const board = newBoard()
  const asset = crypto.randomUUID()
  const layers = [newLayer('photo',0,asset), newLayer('note',1), newLayer('text',2)]
  board.layers = layers
  return { board, layers, asset, group:setGrouping(board,layers.slice(0,2).map(x=>x.id)) }
}
it('groups disjoint flat layers and moves them rigidly at the board edge',()=>{
  const { board, layers, group } = sample()
  expect(group.layers).toBe(board.layers)
  const ids=expandedSelection(group,[layers[1]!.id])
  expect(ids).toEqual(layers.slice(0,2).map(l=>l.id))
  const moved=moveSelection(group.layers,ids,-2000,2000)
  expect(moved[1]!.x-moved[0]!.x).toBe(layers[1]!.x-layers[0]!.x)
  expect(moved[1]!.y-moved[0]!.y).toBe(layers[1]!.y-layers[0]!.y)
  expect(moved[2]).toBe(layers[2])
  expect(setGrouping(group,ids,true)).toEqual(board)
})
it('remaps copied member IDs and retains original assets and layer order',()=>{
  const {layers,group,asset}=sample()
  for(const copy of [copySelection(group,group,[layers[0]!.id]),duplicateBoard(group)]){
    const ids=copy.groups!.at(-1)!.layerIds
    expect(copy.groups!.at(-1)!.id).not.toBe(group.groups![0]!.id)
    expect(ids.every(id=>!layers.some(l=>l.id===id))).toBe(true)
    expect(copy.layers.find(l=>l.id===ids[0])?.asset).toBe(asset)
    expect(copy.layers.find(l=>l.id===ids[1])?.kind).toBe('note')
  }
  expect(pruneGroups({...group,layers:group.layers.slice(1)}).groups).toBeUndefined()
})
it('persists and merges groups with existing image IDs; rejects overlaps and dangling members',async()=>{
  const { layers, group, asset }=sample(),state=blank()
  state.assets.push({id:asset,blob:new Blob([Uint8Array.from([255,216,255])],{type:'image/jpeg'})});state.visionBoards=[group]
  expect((await planMerge(blank(),state,[9])).next.visionBoards).toEqual([group])
  const persisted=blank();persisted.visionBoards=[{...group,layers:group.layers.map(l=>l.kind==='photo'?{...l,kind:'note',asset:undefined}:l)}]
  const name=crypto.randomUUID(),db=new PlannerDB(name);await db.save(persisted);db.close()
  const reopened=new PlannerDB(name)
  try{const actual=await reopened.load();expect(actual.visionBoards[0]!.groups).toEqual(group.groups)}
  finally{await reopened.delete()}
  const clashing={id:crypto.randomUUID(),layerIds:[layers[1]!.id,layers[2]!.id]}
  expect(()=>validate({...state,visionBoards:[{...group,groups:[...group.groups!,clashing]}]})).toThrow(/membership/)
  clashing.layerIds[0]=crypto.randomUUID()
  expect(()=>validate({...state,visionBoards:[{...group,groups:[clashing]}]})).toThrow(/membership/)
})
it('loads old boards without groups and round-trips grouped JSON',()=>{
  const state=blank(),board=newBoard()
  board.layers=[newLayer('text',0),newLayer('note',1)]
  state.visionBoards=[board]
  const old=JSON.parse(serialize(state));old.version=10
  expect(parseBackup(JSON.stringify(old))).toEqual(state)
  state.visionBoards=[setGrouping(board,board.layers.map(l=>l.id))]
  expect(parseBackup(serialize(state))).toEqual(state)
})
