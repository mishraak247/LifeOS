import type { FocusRun } from '../../db/productivity'

export type PhaseMinutes = Record<FocusRun['mode'], number>
export const defaultPhaseMinutes: Readonly<PhaseMinutes> = { Focus: 25, 'Short break': 5, 'Long break': 15 }
export const phaseModes = ['Focus', 'Short break', 'Long break'] as const

export type StopwatchState = { elapsedMs: number; startedAt: number | null }
export const blankStopwatch: Readonly<StopwatchState> = { elapsedMs: 0, startedAt: null }

export function stopwatchElapsed(state: StopwatchState, now: number) {
  return Math.min(Number.MAX_SAFE_INTEGER, state.elapsedMs +
    (state.startedAt === null ? 0 : Math.max(0, now - state.startedAt)))
}

export function stopwatchClock(elapsedMs: number) {
  const seconds = Math.floor(elapsedMs / 1000)
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map(value => String(value).padStart(2, '0')).join(':')
}
