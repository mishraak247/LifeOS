import { afterEach, describe, expect, it, vi } from 'vitest'
import { navigationEvent, navigationKey, normalizeNavigation, readNavigation, saveNavigation } from './navigation-preferences'

afterEach(() => {
  vi.restoreAllMocks()
  window.localStorage.removeItem(navigationKey)
})

describe('device-local navigation preferences', () => {
  it('rejects undeclared routes, cross-group IDs and duplicate rows and restores missing sections', () => {
    const prefs = normalizeNavigation({version:1,groups:{ Day: [
      {id:'/timer', label:' Focus room ',hidden:true},
      {id:'/timer',label:'Duplicate'}, {id:'/notebook'}, {id:'/settings'},
      {id:'https://example.test/'}, {id:'/',label:'',hidden:true},
    ] } })
    expect(prefs.Day.slice(0,2)).toEqual([{id:'/timer',label:'Focus room',hidden:true},{id:'/',label:'Today',hidden:false}])
    expect(prefs.Day.map(row => row.id)).toEqual(['/timer','/','/tasks','/calendar','/work','/upcoming','/reminders'])
    expect(prefs.Notes[0]).toEqual({id:'/notebook',label:'Notebook',hidden:false})
  })

  it('ignores bad, oversized and unknown-version stored data', () => {
    for (const raw of ['{bad','x'.repeat(12001),'{"version":2,"groups":{"Day":[{"id":"/","label":"Unrecognized"}]}}']) {
      window.localStorage.setItem(navigationKey,raw)
      expect(readNavigation().Day[0]?.label).toBe('Today')
    }
  })

  it('saves explicitly, announces changes and resets only the navigation key', () => {
    const cb = vi.fn()
    window.addEventListener(navigationEvent,cb)
    const prefs = readNavigation()
    const entry = prefs.Day[1]
    if (!entry) throw new Error('Tasks link missing')
    entry.label = 'My tasks'
    expect(readNavigation().Day[1]?.label).toBe('Tasks')
    expect(saveNavigation(prefs)).toBe(true)
    expect(readNavigation().Day[1]?.label).toBe('My tasks')
    expect(saveNavigation(null)).toBe(true)
    expect(readNavigation().Day[1]?.label).toBe('Tasks')
    expect(cb).toHaveBeenCalledTimes(2)
    window.removeEventListener(navigationEvent,cb)
  })

  it('uses defaults and reports failure when storage access is denied', () => {
    vi.spyOn(window,'localStorage','get').mockImplementation(() => { throw new Error('denied') })
    expect(readNavigation().Day[0]?.label).toBe('Today')
    expect(saveNavigation(readNavigation())).toBe(false)
  })
})
