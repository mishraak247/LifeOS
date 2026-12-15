import { expect, test } from 'vitest'
import type { JSONContent } from '@tiptap/core'
import type { Asset } from '../../db/living'
import { emergencyExport } from './emergency-export'

function fixture() {
  const a=crypto.randomUUID(),b=crypto.randomUUID()
  const doc:JSONContent={type:'doc',content:[
    {type:'paragraph',content:[{type:'text',text:'Preserve this text'}]},
    {type:'image',attrs:{src:a}},
    {type:'image',attrs:{src:b}},
    {type:'image',attrs:{src:a}},
  ]}
  const first=new Blob(['first'],{type:'image/png'})
  const second=new Blob(['second'],{type:'image/png'})
  const media=new Map<string,Asset>([[a,{id:a,blob:first}],[b,{id:b,blob:second}]])
  return {a,b,doc,media,first,second}
}
const payload='data:image/png;base64,iVBORw0KGgo='
test('preserves successful unique image and identifies failed image',async()=>{
  const {a,b,doc,media,first}=fixture()
  const result=await emergencyExport('note',doc,media,async blob=>{
    if(blob!==first)throw Error('read failure')
    return payload
  })
  expect(result.doc).toEqual(doc)
  expect(result.assets).toEqual([{id:a,data:payload}])
  expect(result.missingAssets).toEqual([{id:b,reason:'encoding failed'}])
  expect(result.format).toContain('partial images')
})
test('document only if all images fail or are absent',async()=>{
  const {a,b,doc,media}=fixture()
  media.delete(b)
  const result=await emergencyExport('note',doc,media,async()=>{throw Error('read failure')})
  expect(result.doc).toEqual(doc)
  expect(result.assets).toEqual([])
  expect(result.missingAssets).toEqual([{id:a,reason:'encoding failed'},{id:b,reason:'unavailable'}])
  expect(result.format).toContain('document only')
})
test('complete export includes all unique images',async()=>{
  const {a,b,doc,media}=fixture()
  const result=await emergencyExport('note',doc,media,async()=>payload)
  expect(result.assets.map(asset=>asset.id)).toEqual([a,b])
  expect(result.missingAssets).toEqual([])
  expect(result.format).toBe('LifeOS emergency note recovery')
})
