import { describe, expect, it } from 'vitest'
import { blank, newTask } from '../../db/schema'
import { planMerge } from './merge'

describe('selective merge', () => {
  it('imports selected tasks, leaves other sections and preferences untouched, and deduplicates repeats', async () => {
    const base = blank(), incoming = blank()
    const task = { ...newTask('2026-12-15'), title: 'Test task' }
    incoming.tasks.push(task)
    incoming.settings.name = 'Incoming name'
    const first = await planMerge(base, incoming, [0])
    expect(first.added).toBe(1)
    expect(first.next.tasks).toEqual([task])
    expect(first.next.settings).toEqual(base.settings)
    expect(base.tasks).toEqual([])
    const second = await planMerge(first.next, incoming, [0])
    expect(second.added).toBe(0)
    expect(second.skipped).toBe(1)
  })
  it('deduplicates records with reordered properties without accepting changed values', async () => {
    const base = blank(), incoming = blank()
    const task = { ...newTask('2026-12-15'), title: 'Same record' }
    base.tasks.push(task)
    const reordered = Object.fromEntries(Object.entries(task).reverse()) as typeof task
    incoming.tasks.push(reordered)
    expect((await planMerge(base, incoming, [0])).skipped).toBe(1)
    incoming.tasks[0] = { ...reordered, title: 'Different record' }
    await expect(planMerge(base, incoming, [0])).rejects.toThrow('Conflict')
    expect(base.tasks[0]?.title).toBe('Same record')
  })
  it('rejects changed matching IDs without mutating local records', async () => {
    const base = blank(), incoming = blank()
    const task = { ...newTask('2026-12-15'), title: 'Original' }
    base.tasks.push(task)
    incoming.tasks.push({ ...task, title: 'Changed' })
    await expect(planMerge(base, incoming, [0])).rejects.toThrow('Conflict')
    expect(base.tasks[0]?.title).toBe('Original')
  })
  it('rejects a selected task whose project dependency is absent', async () => {
    const base = blank(), incoming = blank()
    incoming.tasks.push({ ...newTask('2026-12-15'), title: 'Linked', projectId: crypto.randomUUID(), column: 'To do' })
    await expect(planMerge(base, incoming, [0])).rejects.toThrow()
  })
})
