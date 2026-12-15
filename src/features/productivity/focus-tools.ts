import type { FocusRun } from '../../db/productivity'

/** Completed focus sessions only; titles are historical snapshots, not live references. */
export function taskFocusTotals(runs: readonly FocusRun[]) {
  const totals = new Map<string, { title: string; seconds: number; sessions: number }>()
  for (const run of runs) {
    if (run.mode !== 'Focus' || run.status !== 'Completed' || !run.taskId) continue
    const previous = totals.get(run.taskId)
    totals.set(run.taskId, { title: previous?.title ?? run.title, seconds: (previous?.seconds ?? 0) + run.duration, sessions: (previous?.sessions ?? 0) + 1 })
  }
  return Array.from(totals, ([id, value]) => ({ id, ...value })).sort((a, b) => b.seconds - a.seconds || a.title.localeCompare(b.title))
}

/** One completed focus counts toward a long break; a completed long break resets the cycle. */
export function nextFocusMode(runs: readonly FocusRun[], longEvery: number): FocusRun['mode'] {
  if (!Number.isInteger(longEvery) || longEvery < 1 || longEvery > 12) throw Error('Invalid cycle length.')
  const history = runs.filter(r => r.status === 'Completed').sort((a, b) => (b.ended ?? 0) - (a.ended ?? 0))
  if (history[0]?.mode !== 'Focus') return 'Focus'
  let count = 0
  for (const run of history) { if (run.mode === 'Long break') break; if (run.mode === 'Focus') count++ }
  return count >= longEvery ? 'Long break' : 'Short break'
}

/** Locally generated audio; no recorded assets, remote streams or network requests. */
export function noiseSamples(length: number, style: 'White' | 'Soft rain', random = Math.random) {
  if (!Number.isInteger(length) || length < 1 || length > 1000000) throw Error('Invalid audio length.')
  const samples = new Float32Array(length)
  let low = 0
  for (let i = 0; i < length; i++) {
    const white = random() * 2 - 1
    low = .94 * low + .06 * white
    samples[i] = style === 'White' ? white * .35 : Math.max(-1, Math.min(1, low * 1.5 + white * .07))
  }
  return samples
}
