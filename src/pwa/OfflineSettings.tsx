import { useEffect, useState } from 'react'

const supported = () => import.meta.env.PROD && window.isSecureContext && 'serviceWorker' in navigator && 'caches' in window
function workerReady(worker: ServiceWorker) {
  return new Promise<boolean>((resolve) => {
    const channel = new MessageChannel()
    const timer = window.setTimeout(() => { channel.port1.close(); resolve(false) }, 3000)
    channel.port1.onmessage = (event) => {
      clearTimeout(timer)
      channel.port1.close()
      resolve(event.data?.ready === true)
    }
    try { worker.postMessage('LIFEOS_CACHE_STATUS', [channel.port2]) }
    catch { clearTimeout(timer); channel.port1.close(); resolve(false) }
  })
}
export function OfflineSettings() {
  const [status, setStatus] = useState('Checking offline availability…')
  const [busy, setBusy] = useState(false)
  const available = supported()
  useEffect(() => {
    if (!available) return
    let disposed = false
    const refresh = async () => {
      try {
        const registration = await navigator.serviceWorker.getRegistration(new URL('./', document.baseURI))
        const controlled = navigator.serviceWorker.controller
        const ready = controlled ? await workerReady(controlled) : false
        if (disposed) return
        setStatus(registration?.waiting ? 'Update downloaded. Close all LifeOS tabs, then reopen to activate it.' : ready ? 'Offline ready — this release is cached on this device.' : registration?.installing ? 'Preparing offline files…' : registration?.active ? 'Offline files not confirmed. Reload online and check again.' : 'Offline installation is not enabled.')
      } catch { if (!disposed) setStatus('Offline status unavailable.') }
    }
    void refresh()
    const interval = window.setInterval(() => void refresh(), 3000)
    navigator.serviceWorker.addEventListener('controllerchange', refresh)
    return () => { disposed = true; clearInterval(interval); navigator.serviceWorker.removeEventListener('controllerchange', refresh) }
  }, [available])
  async function enable() {
    setBusy(true)
    try {
      const registration = await navigator.serviceWorker.register(new URL('sw.js', document.baseURI), { scope: './', updateViaCache: 'none' })
      if (registration.active) await registration.update()
      setStatus('Offline files requested. The status will update when ready.')
    } catch { setStatus('Could not prepare offline files. Check connectivity, storage and HTTPS.') }
    finally { setBusy(false) }
  }
  return <section className="surface panel flow offline-settings"><h2>Offline &amp; installation</h2><p className="hint">Cache the application locally for offline reloads. This does not back up your planner or sync it to another device.</p><p role="status">{available ? status : 'Available in the production build on HTTPS or localhost.'}</p><button className="button" disabled={!available || busy} onClick={() => void enable()}>Prepare offline / check for updates</button><p className="hint">Once offline ready, use your browser’s Install app or Add to Home Screen option if available. An update waits for all open LifeOS tabs to close. Keep an independent data backup.</p></section>
}
