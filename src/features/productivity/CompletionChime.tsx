import { useEffect, useRef, useState } from 'react'
import { crossedForegroundDeadline, playCompletionChime, type DeadlineObservation } from './completion-chime'

export function CompletionChime({ deadline, now }: { deadline: number | null; now: number }) {
  const context = useRef<AudioContext | null>(null)
  const previous = useRef<DeadlineObservation | null>(null)
  const pending = useRef(false)
  const [enabled, setEnabled] = useState(false)
  const [message, setMessage] = useState('')

  useEffect(() => {
    const forgetDeadline = () => { previous.current = null }
    document.addEventListener('visibilitychange', forgetDeadline)
    return () => {
      document.removeEventListener('visibilitychange', forgetDeadline)
      const audio = context.current
      context.current = null
      if (audio) void audio.close().catch(() => undefined)
    }
  }, [])

  useEffect(() => {
    const current = { deadline, observedAt: now, visible: document.visibilityState === 'visible' }
    const crossed = crossedForegroundDeadline(previous.current, current)
    previous.current = current
    // No attempt to unlock automatically; browsers may suspend audio after permission or visibility changes.
    if (!enabled || !crossed) return
    const audio = context.current
    if (audio?.state !== 'running') return
    try { playCompletionChime(audio) } catch { /* The visible timer completion remains authoritative. */ }
  }, [deadline, enabled, now])

  async function activate(test: boolean) {
    if (pending.current) return
    pending.current = true
    let audio: AudioContext | undefined
    try {
      audio = context.current ?? new AudioContext()
      context.current = audio
      await audio.resume()
      if (context.current !== audio) return
      if (audio.state !== 'running') throw new Error('Audio did not unlock')
      if (test) playCompletionChime(audio)
      else setEnabled(true)
      setMessage('')
    } catch {
      if (!audio || context.current === audio) setMessage('Audio is unavailable or blocked in this browser. The timer still works.')
    } finally { pending.current = false }
  }

  return <div className="flow">
    <button type="button" className="button" aria-pressed={enabled} onClick={() => {
      if (enabled) { setEnabled(false); setMessage('') }
      else void activate(false)
    }}>Completion chime</button>
    <button type="button" className="button" onClick={() => void activate(true)}>Test sound</button>
    <p className="hint">Off by default each time you open this page. Sounds only when this timer ends here in the foreground, not when hidden or closed.</p>
    {message && <small aria-live="polite">{message}</small>}
  </div>
}
