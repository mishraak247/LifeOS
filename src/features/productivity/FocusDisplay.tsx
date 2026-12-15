import { useEffect, useRef, useState } from 'react'

export function FlipClock({ seconds }: { seconds: number }) {
  const value = Math.max(0, Math.floor(seconds))
  const digits = [Math.floor(value / 60), value % 60].map(n => String(n).padStart(2, '0'))
  return <div className="flip-clock" role="timer" aria-label={`${digits[0]} minutes ${digits[1]} seconds`}>
    {digits.map((digit, i) => <div className="flip-card" key={i} aria-hidden="true" data-wide={digit.length > 2}>
      <span className="flip-half flip-top"><span>{digit}</span></span>
      <span className="flip-half flip-bottom"><span>{digit}</span></span>
      <span className="flip-half flip-motion" key={digit}><span>{digit}</span></span>
    </div>)}
  </div>
}

type DisplayProps = { seconds: number; status: string; title: string; action: string; busy: boolean; onAction: () => void; onClose: () => void }
export function FocusDisplay({ seconds, status, title, action, busy, onAction, onClose }: DisplayProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const fullscreenContent = useRef<HTMLDivElement>(null)
  const fullscreenPending = useRef(false)
  const [fullscreenMessage, setFullscreenMessage] = useState('')
  const [keepAwake, setKeepAwake] = useState(false)
  const [awakeStatus, setAwakeStatus] = useState('Off')
  useEffect(() => {
    const dialog = ref.current, content = fullscreenContent.current
    dialog?.showModal()
    return () => {
      if (content && document.fullscreenElement === content) void document.exitFullscreen().catch(() => undefined)
      if (dialog?.open) dialog.close()
    }
  }, [])
  useEffect(() => {
    if (!keepAwake) return
    let disposed = false, pending = false
    let lock: WakeLockSentinel | undefined
    async function acquire() {
      if (disposed || pending || document.visibilityState !== 'visible' || (lock && !lock.released)) return
      pending = true
      try {
        if (!navigator.wakeLock) throw Error('Unsupported')
        const next = await navigator.wakeLock.request('screen')
        if (disposed) { await next.release(); return }
        lock = next
        setAwakeStatus('On')
        next.addEventListener('release', () => { if (!disposed) setAwakeStatus('Released') })
      } catch { if (!disposed) setAwakeStatus('Unavailable') }
      finally { pending = false }
    }
    void acquire()
    document.addEventListener('visibilitychange', acquire)
    return () => { disposed = true; document.removeEventListener('visibilitychange', acquire); void lock?.release().catch(() => undefined) }
  }, [keepAwake])
  async function toggleFullscreen() {
    const content = fullscreenContent.current
    if (!content || fullscreenPending.current) return
    fullscreenPending.current = true
    try {
      if (document.fullscreenElement === content) await document.exitFullscreen()
      else if (document.fullscreenElement) throw Error('Another element is fullscreen')
      else if (document.fullscreenEnabled && typeof content.requestFullscreen === 'function') {
        await content.requestFullscreen()
        if (!content.isConnected && document.fullscreenElement === content) await document.exitFullscreen()
      } else throw Error('Unavailable')
      setFullscreenMessage('')
    } catch { setFullscreenMessage('Browser fullscreen unavailable. The distraction-free view is still available.') }
    finally { fullscreenPending.current = false }
  }
  return <dialog ref={ref} className="focus-display" aria-label="Distraction-free focus clock" onCancel={e => { e.preventDefault(); onClose() }}>
    <div className="focus-fullscreen-content" ref={fullscreenContent}>
    <div className="focus-display-toolbar"><span>{title}</span><button type="button" onClick={()=>void toggleFullscreen()}>Toggle browser fullscreen</button><button type="button" onClick={onClose} autoFocus>Exit focus view <span aria-hidden="true">×</span></button></div>
    <div className="focus-display-main">
      <FlipClock seconds={seconds}/>
      <button type="button" className="focus-display-action" aria-label={action} disabled={busy} onClick={onAction}>{action === 'Pause' ? 'Ⅱ' : action === 'Record completed session' ? '✓' : '▶'}</button>
      <span role="status" className="focus-display-status">{status}</span>
    </div>
    <div className="focus-display-footer"><label><input type="checkbox" checked={keepAwake} onChange={e => { setKeepAwake(e.target.checked); setAwakeStatus(e.target.checked ? 'Requesting' : 'Off') }}/> Keep screen awake</label><span>{awakeStatus}</span></div>
    {fullscreenMessage && <span role="status">{fullscreenMessage}</span>}
    </div>
  </dialog>
}
