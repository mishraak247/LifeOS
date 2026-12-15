import { expect, it } from 'vitest'
import { blank, parseBackup, preferences, serialize, widgets } from './schema'

it('round-trips a custom widget order without changing visibility or disclosure', () => {
  const state = blank()
  state.settings.widgetOrder = [...widgets].reverse()
  state.settings.hidden = ['care']
  state.settings.collapsed = ['tasks']
  const text = serialize(state)
  expect(JSON.parse(text).version).toBe(16)
  expect(parseBackup(text).settings).toEqual(state.settings)
})

it('rejects incomplete or duplicate orders and reads earlier backups without one', () => {
  const state = blank()
  expect(preferences.safeParse({ ...state.settings, widgetOrder: ['care'] }).success).toBe(false)
  expect(preferences.safeParse({ ...state.settings, widgetOrder: [...widgets.slice(0, 4), 'care'] }).success).toBe(false)
  expect(parseBackup(JSON.stringify({ version: 13, planner: state })).settings.widgetOrder).toBeUndefined()
  expect(() => parseBackup(JSON.stringify({ version: 13, planner: {
    ...state, settings: { ...state.settings, widgetOrder: [...widgets] },
  } }))).toThrow(/widget ordering/)
})
