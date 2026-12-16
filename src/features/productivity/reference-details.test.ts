import {expect,test} from 'vitest'
import {searchStickers,stickerSymbols} from '../vision/sticker-catalog'
import {focusBreakdown,focusDuration} from './focus-breakdown'
import {startFocus,finishFocus,cancelFocus} from './domain'
test('sticker search preserves legacy symbols and filters named categories',()=>{
  expect(stickerSymbols.slice(0,7)).toEqual(['★','♥','✿','✦','☀','☾','✓'])
  expect(new Set(stickerSymbols).size).toBe(stickerSymbols.length)
  expect(searchStickers('tulip','Nature').map(x=>x.value)).toEqual(['🌷'])
  expect(searchStickers('tulip','Daily life')).toEqual([])
})
test('focus report includes completed unlinked and linked work, never breaks or cancelled runs',()=>{
  const now=new Date(2026,11,16,10).getTime()
  const linked=startFocus(crypto.randomUUID(),'Focus','Study',120,now-120000,crypto.randomUUID());finishFocus(linked,now)
  const unlinked=startFocus(crypto.randomUUID(),'Focus','Focus',60,now-60000);finishFocus(unlinked,now)
  const rest=startFocus(crypto.randomUUID(),'Short break','Break',60,now-60000);finishFocus(rest,now)
  const cancelled=startFocus(crypto.randomUUID(),'Focus','Cancelled',180,now);cancelFocus(cancelled,now+1000)
  const all=[linked,unlinked,rest,cancelled]
  const report=focusBreakdown(all,'2026-12-16','Monday','Week')
  expect(report.days.map(row=>row.key)).toEqual(['2026-12-14','2026-12-15','2026-12-16','2026-12-17','2026-12-18','2026-12-19','2026-12-20'])
  expect(report.total).toBe(180)
  expect(report.tasks.map(row=>[row.label,row.seconds])).toEqual([['Study',120],['Focus without a task',60]])
  expect(report.days[2]?.seconds).toBe(180)
  expect(focusBreakdown(all,'2026-12-16','Sunday','Month').days).toHaveLength(31)
  expect(focusDuration(report.total)).toBe('3 min')
})
