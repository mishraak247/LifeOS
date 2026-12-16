import { useState } from 'react'
import { parseQuickCapture, quickCaptureLimit, type CaptureDraft } from './quick-capture'

export function QuickCapture({ defaultDate, openEditor }: {
  defaultDate: string
  openEditor: (draft: { date: string; title: string; time?: string }) => void
}) {
  const [text, setText] = useState('')
  const [preview, setPreview] = useState<CaptureDraft | null>(null)
  const [invalid, setInvalid] = useState(false)

  return <form className="flow quick-capture" onSubmit={event => {
    event.preventDefault()
    const parsed = parseQuickCapture(text, new Date())
    setPreview(parsed)
    setInvalid(!parsed)
  }}>
    <label className="flow">Task in a few words
      <input
        value={text}
        onChange={event => { setText(event.target.value); setPreview(null); setInvalid(false) }}
        maxLength={quickCaptureLimit}
        placeholder="Call the dentist tomorrow at 3pm"
        aria-describedby="quick-capture-hint"
      />
    </label>
    <small id="quick-capture-hint" className="hint">
      End with today or tomorrow (relative to this device), optionally followed by a time like “at 3pm” or “at 15:00”. Nothing is saved until you save in the task editor.
    </small>
    <div><button className="button" type="submit" disabled={!text.trim()}>Review task details</button></div>
    {invalid && <p role="alert">Shorten the title to 160 characters and try again.</p>}
    {preview && <>
      <dl className="quick-capture-preview" aria-label="Task preview">
        <dt>Title</dt><dd>{preview.title}</dd>
        <dt>Due date</dt><dd>{preview.date ?? 'Not inferred'}</dd>
        <dt>Time</dt><dd>{preview.time ?? 'Not inferred'}</dd>
      </dl>
      {!preview.date && <small className="hint">
        No date or time was inferred. The task editor will start on {defaultDate}; you can change it there.
      </small>}
      <div><button className="button dark" type="button" onClick={() => openEditor({
        date: preview.date ?? defaultDate, title: preview.title, ...(preview.time === undefined ? {} : { time: preview.time }),
      })}>Open task editor</button></div>
    </>}
  </form>
}
