import { expect, it } from 'vitest'
import { completion, draftTitles, focusMinutes, priorities } from './domain'
const task = {id:'a',title:'Write',date:'2026-12-15',time:'',priority:'Normal' as const,completed:false}
it('ranks earlier unfinished tasks and deduplicates occurrences',()=>{
  expect(priorities([task,{...task},{...task,id:'b',priority:'High'},{...task,id:'c',date:'2026-12-14'},{...task,id:'d',completed:true}]).map(t=>t.id)).toEqual(['c','b','a'])
})
it('rejects duplicate or oversized drafts',()=>{
  expect(()=>draftTitles('  Write  ',['write'])).toThrow()
  expect(()=>draftTitles('A\na',[])).toThrow()
  expect(()=>draftTitles('a'.repeat(161),[])).toThrow()
  expect(draftTitles('A\n B ',[])).toEqual(['A','B'])
})
it('reports empty completion honestly',()=>{expect(completion(0,0)).toBeNull();expect(completion(1,3)).toBe(33)})
it('counts completed focus sessions only, on a half-open date interval',()=>{
  const run={mode:'Focus',status:'Completed',duration:1500,ended:100}
  expect(focusMinutes([run,{...run,status:'Cancelled'},{...run,mode:'Short break'},{...run,ended:200}],100,200)).toBe(25)
})
