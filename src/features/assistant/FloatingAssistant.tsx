import { Sparkles, X } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { dayKey } from '../../lib/date'
import { Assistant } from './Assistant'

/**
 * Local assistant launcher. The full route remains available; opening the
 * dock does not change the route, the selected day or any planner records.
 */
export function FloatingAssistant({ selected }: { selected: Date }) {
  const trigger = useRef<HTMLButtonElement>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const [open, setOpen] = useState(false)
  const [initialized, setInitialized] = useState(false)
  const date = dayKey(selected)

  const show = useCallback(() => {
    const target = dialog.current
    if (!target || target.open || document.querySelector('dialog[open]')) return
    setInitialized(true)
    target.showModal()
    setOpen(true)
  }, [])

  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      const target = event.target
      if (
        event.defaultPrevented || event.repeat || event.isComposing ||
        !event.altKey || !event.shiftKey || event.ctrlKey || event.metaKey ||
        event.code !== 'KeyA' ||
        (target instanceof Element && target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])')) ||
        document.querySelector('dialog[open]')
      ) return
      event.preventDefault()
      show()
    }
    window.addEventListener('keydown', shortcut)
    return () => window.removeEventListener('keydown', shortcut)
  }, [show])

  function close() {
    dialog.current?.close()
  }

  function restoreFocus() {
    setOpen(false)
    trigger.current?.focus({ preventScroll: true })
  }

  return <>
    <button ref={trigger} type="button" className="assistant-dock-launcher"
      aria-label="Open LifeOS Assistant" aria-keyshortcuts="Alt+Shift+A"
      aria-haspopup="dialog" aria-controls="lifeos-assistant-dock" aria-expanded={open}
      title="Open LifeOS Assistant (Alt+Shift+A)" onClick={show}>
      <Sparkles aria-hidden="true" size={18} />
      <span>Ask LifeOS</span>
      <kbd aria-hidden="true">Alt+Shift+A</kbd>
    </button>
    <dialog id="lifeos-assistant-dock" ref={dialog} className="assistant-dock"
      aria-labelledby="lifeos-assistant-dock-title" onClose={restoreFocus}>
      <div className="assistant-dock-heading">
        <div>
          <h2 id="lifeos-assistant-dock-title">LifeOS Assistant</h2>
          <span className="hint">Local only</span>
        </div>
        <button type="button" className="icon-button" aria-label="Close LifeOS Assistant" onClick={close}>
          <X aria-hidden="true" size={18} />
        </button>
      </div>
      {initialized && <Assistant key={date} selected={selected} presentation="dock" />}
      <div className="assistant-dock-footer">
        <Link to={'/assistant?date='+date} onClick={close}>Open full assistant</Link>
      </div>
    </dialog>
  </>
}
