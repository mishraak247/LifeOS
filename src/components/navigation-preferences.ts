export const navigationGroups = {
  Day: [
    ['/', 'Today'], ['/tasks', 'Tasks'], ['/calendar', 'Calendar'], ['/work', 'Work'],
    ['/upcoming', 'Upcoming'], ['/timer', 'Timer'], ['/reminders', 'Reminders'],
  ],
  Health: [
    ['/care', 'Self-care'], ['/habits', 'Habits'], ['/trackers', 'Trackers'],
    ['/products', 'Products'], ['/fitness', 'Fitness'], ['/supplements', 'Supplements'],
  ],
  'Home & Money': [
    ['/groceries', 'Groceries'], ['/meals', 'Meals'], ['/recipes', 'Recipes'],
    ['/money', 'Money'], ['/goals', 'Goals'],
  ],
  Notes: [['/notebook', 'Notebook'], ['/vision', 'Vision board'], ['/assistant', 'Assistant']],
} as const

export type NavigationGroup = keyof typeof navigationGroups
export type NavigationId = (typeof navigationGroups)[NavigationGroup][number][0]
export type NavigationEntry = { id: NavigationId; label: string; hidden: boolean }
export type NavigationPreferences = Record<NavigationGroup, NavigationEntry[]>

export const navigationKey = 'lifeos.navigation.v1'
export const navigationEvent = 'lifeos:navigation-changed'
export const navigationGroupNames = Object.keys(navigationGroups) as NavigationGroup[]

function object(value: unknown): Record<string, unknown> | undefined {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : undefined
}

export function cleanLabel(value: unknown, fallback: string) {
  if (typeof value !== 'string') return fallback
  const text = Array.from(value, character => {
    const code = character.codePointAt(0) ?? 0
    return code < 32 || code === 127 || (code >= 0x202a && code <= 0x202e) ||
      (code >= 0x2066 && code <= 0x2069) ? ' ' : character
  }).join('').trim()
  const clean = Array.from(text).slice(0, 32).join('')
  return clean || fallback
}

export function canHideNavigation(id: NavigationId) {
  return !navigationGroupNames.some((group) => navigationGroups[group][0][0] === id)
}

export function normalizeNavigation(value: unknown): NavigationPreferences {
  const root = object(value)
  const saved = root?.version === 1 ? object(root.groups) : undefined
  return Object.fromEntries(navigationGroupNames.map(group => {
    const list = navigationGroups[group]
    const rows = saved?.[group]
    const entries: NavigationEntry[] = []
    const seen = new Set<NavigationId>()
    if (Array.isArray(rows)) {
      for (const row of rows.slice(0, 64)) {
        const candidate = object(row)
        const match = list.find(([id]) => id === candidate?.id)
        if (!match || seen.has(match[0])) continue
        const [id, fallback] = match
        seen.add(id)
        entries.push({ id, label: cleanLabel(candidate?.label, fallback), hidden: canHideNavigation(id) && candidate?.hidden === true })
      }
    }
    for (const [id, label] of list) {
      if (!seen.has(id)) entries.push({ id, label, hidden: false })
    }
    return [group, entries]
  })) as NavigationPreferences
}

export function readNavigation() {
  try {
    const raw = window.localStorage.getItem(navigationKey)
    return normalizeNavigation(raw && raw.length <= 12000 ? JSON.parse(raw) : undefined)
  } catch { return normalizeNavigation(undefined) }
}

export function saveNavigation(groups: NavigationPreferences | null) {
  try {
    if (groups) window.localStorage.setItem(navigationKey, JSON.stringify({ version: 1, groups: normalizeNavigation({ version: 1, groups }) }))
    else window.localStorage.removeItem(navigationKey)
  } catch { return false }
  window.dispatchEvent(new Event(navigationEvent))
  return true
}
