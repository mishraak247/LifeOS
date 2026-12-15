import { useLayoutEffect, useId, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'

interface Props {
  title: string
  children: ReactNode
  onDismiss: () => void
}

export function Dialog({ title, children, onDismiss }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  useLayoutEffect(() => {
    const element = dialog.current!
    element.showModal()
    return () => element.close()
  }, [])

  return (
    <dialog ref={dialog} aria-labelledby={titleId} onCancel={event => { event.preventDefault(); onDismiss() }}>
      <div className="dialog-title">
        <h2 id={titleId}>{title}</h2>
        <button className="icon-button" type="button" onClick={onDismiss} aria-label="Close">
          <X aria-hidden="true" />
        </button>
      </div>
      {children}
    </dialog>
  )
}
