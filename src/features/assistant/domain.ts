/** Deterministic local planning helpers. No model, network, or credential access. */
export type Candidate = { id: string; title: string; date: string; time: string; priority: 'High' | 'Normal' | 'Low'; completed: boolean }
const priority = { High: 0, Normal: 1, Low: 2 }
export function priorities(items: readonly Candidate[], limit = 5) {
  const unique = new Map<string, Candidate>()
  for (const item of items) if (!item.completed) unique.set(`${item.id}:${item.date}`, item)
  return [...unique.values()].sort((a,b) => a.date.localeCompare(b.date) || priority[a.priority] - priority[b.priority] || (a.time || '99:99').localeCompare(b.time || '99:99') || a.title.localeCompare(b.title) || a.id.localeCompare(b.id)).slice(0,limit)
}
export function titleKey(value: string) { return value.trim().replace(/\s+/g,' ').toLowerCase() }
export function draftTitles(text: string, existing: readonly string[]): string[] {
  if (text.length > 2000) throw Error('Keep the draft under 2,000 characters.')
  const lines = text.split(/\r?\n/).map(s=>s.trim()).filter(Boolean)
  if (!lines.length || lines.length > 5) throw Error('Enter one to five task titles, one per line.')
  const seen = new Set(existing.map(titleKey))
  for (const title of lines) {
    if (title.length > 160) throw Error('Each task title must be at most 160 characters.')
    if (seen.has(titleKey(title))) throw Error('A duplicate task was found. Review the titles before continuing.')
    seen.add(titleKey(title))
  }
  return lines
}
export function completion(done: number, total: number) { return total ? Math.round(done / total * 100) : null }
export function focusMinutes(runs: readonly {mode: string; status: string; duration: number; ended: number | null}[], start: number, end: number) {
  return Math.floor(runs.reduce((sum,r) => sum + (r.mode==='Focus' && r.status==='Completed' && r.ended!==null && r.ended>=start && r.ended<end ? r.duration : 0),0)/60)
}
