import { describe, expect, it } from 'vitest'
import { csvCell, markdown } from './exports'
import { storedZip } from './zip'
import { defaults, preferences } from '../../db/schema'

describe('M3.1 recovery settings and exports', () => {
  it('retains legacy preferences and accepts new optional values', () => {
    expect(preferences.parse(defaults)).toEqual(defaults)
    expect(preferences.parse({ ...defaults, theme: 'By the sun', textSize: 'Large', dayStart: '07:00', nightStart: '19:00' }).theme).toBe('By the sun')
  })
  it('neutralizes formula-like CSV values and escapes quotes', () => {
    expect(csvCell('=1+1')).toBe('"\'=1+1"')
    expect(csvCell('  @x')).toBe('"\'  @x"')
    expect(csvCell('a"b')).toBe('"a""b"')
  })
  it('exports structured headings and checklists', () => {
    expect(markdown({ type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Plan' }] })).toBe('## Plan')
    expect(markdown({ type: 'taskList', content: [{ type: 'taskItem', attrs: { checked: true }, content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Done' }] }] }] })).toBe('- [x] Done')
  })
  it('rejects unsafe ZIP entry names', () => {
    expect(() => storedZip([{ name: '../escape', bytes: new Uint8Array() }])).toThrow()
  })
})
