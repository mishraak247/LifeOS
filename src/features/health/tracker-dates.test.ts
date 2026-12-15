import { expect, test } from 'vitest'
import { blank, parseBackup, serialize } from '../../db/schema'
import type { AdvancedTracker } from '../../db/health'
import { trackerCountsOn, toggleTrackerArchive, recordTracker } from './domain'

test('new trackers do not affect dates before their start; archive history survives restoration and backup', () => {
  const t: AdvancedTracker = { id: crypto.randomUUID(), title:'Reading',kind:'Number',unit:'page',target:1,step:1,archived:false,start:'2026-12-15',logs:[] }
  expect(trackerCountsOn(t,'2001-01-02')).toBe(false)
  expect(trackerCountsOn(t,'2026-12-15')).toBe(true)
  toggleTrackerArchive(t,'2026-12-16')
  expect(trackerCountsOn(t,'2026-12-15')).toBe(true)
  expect(trackerCountsOn(t,'2026-12-16')).toBe(false)
  toggleTrackerArchive(t,'2026-12-18')
  expect(trackerCountsOn(t,'2026-12-17')).toBe(false)
  expect(trackerCountsOn(t,'2026-12-18')).toBe(true)
  recordTracker(t,'2001-01-02',1)
  expect(trackerCountsOn(t,'2001-01-02')).toBe(true)
  const state = blank()
  state.advancedTrackers.push(t)
  expect(parseBackup(serialize(state)).advancedTrackers).toEqual([t])
})

test('legacy trackers keep the existing active policy and real logs', () => {
  const t: AdvancedTracker = { id:crypto.randomUUID(),title:'Legacy',kind:'Number',unit:'count',target:1,step:1,archived:false,logs:[] }
  expect(trackerCountsOn(t,'2001-01-02')).toBe(true)
  recordTracker(t,'2001-01-02',1)
  toggleTrackerArchive(t,'2026-12-15')
  expect(trackerCountsOn(t,'2001-01-02')).toBe(true)
  expect(trackerCountsOn(t,'2001-01-03')).toBe(false)
})
