const MAX_SECONDS = 4 * 60 * 60
const MAX_ROUNDS = 20
export type TimerPlan = { work: number; rest: number; rounds: number }
export type DeadlineTimer = { plan: TimerPlan; elapsedMs: number; startedAt: number | null }

export function validTimerPlan({ work, rest, rounds }: TimerPlan) {
  return Number.isInteger(work) && work > 0 && work <= MAX_SECONDS &&
    Number.isInteger(rest) && rest >= 0 && rest <= MAX_SECONDS &&
    Number.isInteger(rounds) && rounds >= 1 && rounds <= MAX_ROUNDS
}

const totalMs = ({ work, rest, rounds }: TimerPlan) => (work * rounds + rest * (rounds - 1)) * 1000

export function timerDeadline({ plan, elapsedMs, startedAt }: DeadlineTimer) {
  return startedAt === null ? null : startedAt + totalMs(plan) - elapsedMs
}

export function timerElapsed(timer: DeadlineTimer, now: number) {
  return Math.min(totalMs(timer.plan), timer.elapsedMs + (timer.startedAt === null ? 0 : Math.max(0, now - timer.startedAt)))
}

export function timerPosition(timer: DeadlineTimer, now: number) {
  const { work, rest, rounds } = timer.plan
  const elapsed = timerElapsed(timer, now)
  if (elapsed >= totalMs(timer.plan)) return { phase: 'Complete', round: rounds, left: 0 } as const
  const periodMs = (work + rest) * 1000
  const offset = elapsed % periodMs
  const resting = offset >= work * 1000
  const left = Math.ceil(((resting ? periodMs : work * 1000) - offset) / 1000)
  return { phase: resting ? 'Rest' : 'Work', round: Math.floor(elapsed / periodMs) + 1, left } as const
}

export function readDeadlineTimer(raw: string | null): DeadlineTimer | null {
  if (raw === null) return null
  try {
    const value = JSON.parse(raw)
    if (value?.version !== 1 || !value.plan || !validTimerPlan(value.plan) ||
      !Number.isSafeInteger(value.elapsedMs) || value.elapsedMs < 0 || value.elapsedMs > totalMs(value.plan) ||
      (value.startedAt !== null && (!Number.isSafeInteger(value.startedAt) || value.startedAt < 0))) return null
    return { plan: value.plan, elapsedMs: value.elapsedMs, startedAt: value.startedAt }
  } catch { return null }
}

export function timerClock(seconds: number) {
  const min = Math.floor(seconds / 60)
  const sec = String(seconds % 60).padStart(2, '0')
  return min >= 60 ? `${Math.floor(min / 60)}:${String(min % 60).padStart(2, '0')}:${sec}` : `${String(min).padStart(2, '0')}:${sec}`
}

export type SetRest = { seconds: number; sets: number; done: number; deadline: number | null }

export function validSetRest(seconds: number, sets: number) {
  return Number.isInteger(seconds) && seconds > 0 && seconds <= MAX_SECONDS &&
    Number.isInteger(sets) && sets >= 1 && sets <= 100
}

export function readSetRest(raw: string | null): SetRest | null {
  if (raw === null) return null
  try {
    const value = JSON.parse(raw)
    if (value?.version !== 1 || !validSetRest(value.seconds, value.sets) ||
      !Number.isInteger(value.done) || value.done < 0 || value.done > value.sets ||
      (value.deadline !== null && (!Number.isSafeInteger(value.deadline) || value.deadline < 0 || value.done === 0 || value.done === value.sets))) return null
    return { seconds: value.seconds, sets: value.sets, done: value.done, deadline: value.deadline }
  } catch { return null }
}

export function remainingSetRest(state: SetRest, now: number) {
  return state.deadline === null ? 0 : Math.min(state.seconds, Math.max(0, Math.ceil((state.deadline - now) / 1000)))
}
