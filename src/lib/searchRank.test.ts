import { expect, it } from 'vitest'
import { rankResults } from './searchRank'
const records = [{name:'Other',kind:'Task',path:'/',extra:'weekly work'}, {name:'Work notes',kind:'Note',path:'/notebook',extra:'weekly'}, {name:'Work',kind:'Project',path:'/work',extra:'weekly'}]
it('ranks title matches ahead of incidental matches and handles multiple words', () => {
  expect(rankResults(records, 'work').map(r=>r.name)).toEqual(['Work','Work notes','Other'])
  expect(rankResults(records, 'weekly work')).toHaveLength(3)
  expect(rankResults(records, 'missing')).toEqual([])
})
it('does not silently truncate matching records', () => {
  expect(rankResults(Array.from({length: 75},(_,i)=>({...records[0]!,name:'Task '+i})), 'task')).toHaveLength(75)
})
