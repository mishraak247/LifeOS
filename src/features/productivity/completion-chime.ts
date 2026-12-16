export type DeadlineObservation = {
  deadline: number | null
  observedAt: number
  visible: boolean
}

/** Do not chime on restored timers, hidden/sleep catch-up, changed deadlines or duplicate renders. */
export function crossedForegroundDeadline(previous: DeadlineObservation | null, current: DeadlineObservation) {
  return previous !== null && current.deadline !== null &&
    previous.deadline === current.deadline && previous.visible && current.visible &&
    previous.observedAt < current.deadline && current.observedAt >= current.deadline &&
    current.observedAt - previous.observedAt <= 1500
}

export function playCompletionChime(context: AudioContext) {
  const oscillator = context.createOscillator()
  const gain = context.createGain()
  const at = context.currentTime
  oscillator.type = 'sine'
  oscillator.frequency.setValueAtTime(660, at)
  oscillator.frequency.setValueAtTime(880, at + 0.12)
  gain.gain.setValueAtTime(0, at)
  gain.gain.linearRampToValueAtTime(0.10, at + 0.025)
  gain.gain.exponentialRampToValueAtTime(0.001, at + 0.33)
  oscillator.connect(gain)
  gain.connect(context.destination)
  oscillator.onended = () => { oscillator.disconnect(); gain.disconnect() }
  oscillator.start(at)
  oscillator.stop(at + 0.34)
}
