import { expect, it } from 'vitest'
import { decodeDraft, storeDraft, readDraft, removeDraft, clearNoteDrafts } from './draft'
it('rejects malformed or oversized recovery records',()=>{
  expect(decodeDraft('{')).toBeUndefined()
  expect(decodeDraft(JSON.stringify({owner:'a',base:'b',body:'x'.repeat(300000)}))).toBeUndefined()
})
it('guards draft ownership and does not erase a newer copy',()=>{
  clearNoteDrafts()
  const a={owner:'one',base:'original',body:'first'},b={...a,body:'second'}
  expect(storeDraft('note',a)).toBe(true)
  expect(storeDraft('note',{...b,owner:'two'})).toBe(false)
  expect(storeDraft('note',b)).toBe(true)
  removeDraft('note',a); expect(readDraft('note')).toEqual(b)
  removeDraft('note',b); expect(readDraft('note')).toBeUndefined()
})
