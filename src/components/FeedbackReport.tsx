import { useState } from 'react'
import { Dialog } from './Dialog'

const categories = ['Bug', 'Idea', 'Question'] as const
type Category = (typeof categories)[number]
type Redaction = { x: number; y: number; width: number; height: number }

async function prepareImage(file: File, cover: Redaction | null) {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024)
    throw Error('Choose a PNG, JPEG or WebP image up to 5 MiB.')
  const bitmap = await createImageBitmap(file)
  try {
    if (!bitmap.width || !bitmap.height) throw Error('This image cannot be opened.')
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(bitmap.width * scale))
    canvas.height = Math.max(1, Math.round(bitmap.height * scale))
    const context = canvas.getContext('2d')
    if (!context) throw Error('Image editing is unavailable in this browser.')
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    if (cover) {
      const x = Math.floor(canvas.width * cover.x / 100)
      const y = Math.floor(canvas.height * cover.y / 100)
      const right = Math.ceil(canvas.width * Math.min(100, cover.x + cover.width) / 100)
      const bottom = Math.ceil(canvas.height * Math.min(100, cover.y + cover.height) / 100)
      context.fillStyle = '#000'
      context.fillRect(x, y, right - x, bottom - y)
    }
    return canvas.toDataURL('image/png')
  } finally { bitmap.close() }
}

export function FeedbackReport({ close }: { close: () => void }) {
  const [category, setCategory] = useState<Category>('Bug')
  const [description, setDescription] = useState('')
  const [image, setImage] = useState<File>()
  const [cover, setCover] = useState(false)
  const [area, setArea] = useState<Redaction>({ x: 0, y: 0, width: 100, height: 25 })
  const [preview, setPreview] = useState<{ category: Category; description: string; screenshot?: string }>()
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  async function prepare() {
    if (!description.trim()) {
      setMessage('Enter a description before previewing.')
      return
    }
    if (image && cover && (!Object.values(area).every(Number.isFinite) || area.x < 0 || area.y < 0 || area.x >= 100 || area.y >= 100 || area.width < 1 || area.height < 1 || area.width > 100 || area.height > 100)) {
      setMessage('Enter valid percentages for the cover area.')
      return
    }
    setMessage('')
    setBusy(true)
    try {
      const screenshot = image ? await prepareImage(image, cover ? area : null) : undefined
      setPreview({ category, description: description.trim(), ...(screenshot ? { screenshot } : {}) })
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'This image could not be prepared.')
    } finally { setBusy(false) }
  }
  function download() {
    if (!preview) return
    const data = URL.createObjectURL(new Blob([JSON.stringify({ format: 'lifeos-feedback.v1', ...preview }, null, 2)], { type: 'application/json' }))
    try {
      const link = document.createElement('a')
      link.href = data
      link.download = 'LifeOS-feedback.json'
      link.click()
      setMessage('Download requested. The report was not sent anywhere.')
    } finally { window.setTimeout(() => URL.revokeObjectURL(data), 5000) }
  }
  return <Dialog title="LifeOS feedback" onDismiss={close}>
    <p>Prepare a report on this device. LifeOS does not send it or attach planner data.</p>
    {preview ? <div className="feedback-preview">
      <h3>Review before downloading</h3>
      <p><strong>{preview.category}</strong> · {preview.description}</p>
      {preview.screenshot && <img src={preview.screenshot} alt="Screenshot included in the report" />}
      <div className="data-actions">
        <button type="button" className="button" onClick={() => { setPreview(undefined); setMessage('') }}>Edit report</button>
        <button type="button" className="button dark" onClick={download}>Download local report</button>
      </div>
    </div> : <form className="feedback-form" onSubmit={event => { event.preventDefault(); void prepare() }}>
      <fieldset disabled={busy}>
        <legend>Report details</legend>
        <label>Category<select value={category} onChange={event => setCategory(event.target.value as Category)}>{categories.map(option => <option key={option}>{option}</option>)}</select></label>
        <label>Description<textarea value={description} onChange={event => setDescription(event.target.value)} required rows={4} maxLength={2000} /></label>
        <label>Optional screenshot<input type="file" accept="image/png,image/jpeg,image/webp" onChange={event => setImage(event.target.files?.[0])} /></label>
        {image && <><label className="choice"><input type="checkbox" checked={cover} onChange={event => setCover(event.target.checked)} /> Cover private information with a black rectangle</label>
          {cover && <div className="feedback-coordinates">
            {([['x', 'Left'], ['y', 'Top'], ['width', 'Width'], ['height', 'Height']] as const).map(([key, label]) => <label key={key}>{label} (%)
              <input type="number" min={key === 'x' || key === 'y' ? 0 : 1} max={key === 'x' || key === 'y' ? 99 : 100} step={1} required value={area[key]} onChange={event => setArea(previous => ({ ...previous, [key]: Number(event.target.value) }))} />
            </label>)}
          </div>}
        </>}
        <button type="submit" className="button dark">{busy ? 'Preparing report…' : 'Preview report'}</button>
      </fieldset>
    </form>}
    {message && <p role="status">{message}</p>}
  </Dialog>
}
