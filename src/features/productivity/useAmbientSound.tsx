import { useEffect, useRef, useState } from 'react'
import { noiseSamples } from './focus-tools'

export function useAmbientSound() {
  const [style, setStyle] = useState<'White' | 'Soft rain'>('Soft rain')
  const [volume, setVolume] = useState(15)
  const [playing, setPlaying] = useState(false)
  const [message, setMessage] = useState('')
  const audio = useRef<{ context: AudioContext; source: AudioBufferSourceNode; gain: GainNode } | null>(null)
  const pending = useRef(false)
  const generation = useRef(0)
  function stop() {
    generation.current++
    const previous = audio.current
    audio.current = null
    if (previous) { try { previous.source.stop() } catch { /* already stopped */ } void previous.context.close().catch(() => undefined) }
    setPlaying(false)
  }
  useEffect(() => () => {
    generation.current++
    const previous = audio.current
    audio.current = null
    if (previous) { try { previous.source.stop() } catch { /* already stopped */ } void previous.context.close().catch(() => undefined) }
  }, [])
  async function start() {
    if (pending.current || audio.current) return
    pending.current = true
    const ticket = ++generation.current
    let context: AudioContext | undefined
    try {
      context = new AudioContext()
      await context.resume()
      if (ticket !== generation.current) { await context.close(); return }
      const buffer = context.createBuffer(1, Math.min(context.sampleRate * 4, 1000000), context.sampleRate)
      buffer.getChannelData(0).set(noiseSamples(buffer.length, style))
      const source = context.createBufferSource(), gain = context.createGain()
      source.buffer = buffer; source.loop = true; gain.gain.value = volume / 100
      source.connect(gain); gain.connect(context.destination); source.start()
      audio.current = { context, source, gain }; setPlaying(true); setMessage('')
    } catch { if (context && context.state !== 'closed') void context.close().catch(() => undefined); if (ticket === generation.current) setMessage('Audio is unavailable in this browser.') }
    finally { pending.current = false }
  }
  return <div className="ambient-controls"><label>Ambient sound<select value={style} disabled={playing} onChange={e => setStyle(e.target.value as typeof style)}><option>Soft rain</option><option>White</option></select></label><label>Volume <input type="range" min={0} max={50} value={volume} onChange={e => { const v = Number(e.target.value); setVolume(v); if (audio.current) audio.current.gain.gain.value = v / 100 }}/></label><button type="button" className="button" onClick={() => playing ? stop() : void start()}>{playing ? 'Stop sound' : 'Play sound'}</button>{message && <small role="status">{message}</small>}</div>
}
