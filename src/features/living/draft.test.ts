import { expect, it } from 'vitest'
import { decodeDraft, storeDraft, readDraft, readDrafts, removeDraft, clearNoteDrafts } from './draft'
it('rejects malformed or oversized recovery records',()=>{
  expect(decodeDraft('{')).toBeUndefined()
  expect(decodeDraft(JSON.stringify({owner:'a',base:'b',body:'x'.repeat(300000)}))).toBeUndefined()
})
it('preserves separate owners and does not erase a newer copy',()=>{
  clearNoteDrafts()
  const a={owner:'one',base:'original',body:'first'},b={...a,body:'second'}
  expect(storeDraft('note',a)).toBe(true)
  const other={...b,owner:'two'}
  expect(storeDraft('note',other)).toBe(true)
  expect(readDrafts('note')).toHaveLength(2)
  expect(storeDraft('note',b)).toBe(true)
  removeDraft('note',a); expect(readDraft('note','one')).toEqual(b)
  removeDraft('note',b); expect(readDrafts('note')).toEqual([other])
  removeDraft('note',other); expect(readDraft('note')).toBeUndefined()
})

it('reads legacy drafts without evicting them',()=>{
  clearNoteDrafts()
  const old={owner:'legacy',base:'base',body:'old'}
  localStorage.setItem('lifeos:note-draft:note',JSON.stringify(old))
  expect(storeDraft('note',{owner:'new',base:'base',body:'new'})).toBe(true)
  expect(readDrafts('note')).toContainEqual(old)
  clearNoteDrafts()
  expect(readDrafts('note')).toEqual([])
})
