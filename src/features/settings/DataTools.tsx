import { clearNoteDrafts } from '../living/draft'
import { useRef, useState } from 'react'
import { original } from 'immer'
import { Download, Upload } from 'lucide-react'
import { usePlanner } from '../../app/planner'
import { Dialog } from '../../components/Dialog'
import { checkPhotos } from '../../db/assets'
import { blank, exportPlanner, maxBytes, parseBackup, unexpiredPlanner, type Planner } from '../../db/schema'
import { dayKey } from '../../lib/date'
import { csvTable, notebookMarkdown, tables } from './exports'
import { portableZip, readPortableZip } from './zip'
import { planMerge, sections } from './merge'

export function DataTools() {
  const { state, write, error, setError } = usePlanner()
  const file = useRef<HTMLInputElement>(null)
  const importMode = useRef<'replace' | 'merge'>('replace')
  const [merging, setMerging] = useState<Planner | null>(null)
  const [selected, setSelected] = useState<number[]>([])
  const [preview, setPreview] = useState<{ base: Planner; result: Awaited<ReturnType<typeof planMerge>> } | null>(null)
  const [busy, setBusy] = useState(false)
  const [mergeError, setMergeError] = useState('')
  const [pending, setPending] = useState<Planner | 'reset' | null>(null)
  const [ack, setAck] = useState(false)
  const [message, setMessage] = useState('')
  const [table, setTable] = useState<(typeof tables)[number]>('tasks')
  const [exporting, setExporting] = useState(false)
  function download(blob: Blob, name: string) {
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = name
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(link.href), 30000)
  }
  async function zip() {
    setExporting(true)
    try {
      const visible = unexpiredPlanner(state)
      download(await portableZip(await exportPlanner(visible), visible.assets, notebookMarkdown(visible)), 'LifeOS-' + dayKey(new Date()) + '.zip')
      setMessage('ZIP download requested. Check your downloads and keep the file privately.')
    } catch { setError('Could not export ZIP. Check storage and browser support.') }
    finally { setExporting(false) }
  }
  async function backup() {
    try {
      const link = document.createElement('a')
      link.href = URL.createObjectURL(new Blob([await exportPlanner(state)], { type: 'application/json' }))
      link.download = 'LifeOS-' + dayKey(new Date()) + '.json'
      link.click()
      window.setTimeout(() => URL.revokeObjectURL(link.href), 30000)
      setMessage('Backup requested. Check your downloads and store the file privately.')
      return true
    } catch {
      setError('Backup failed. Check available space and the 100 MB limit.')
      return false
    }
  }
  async function read(source: File) {
    setMessage('')
    setError('')
    const mode = importMode.current
    setBusy(true)
    try {
      const zipFile = source.name.toLowerCase().endsWith('.zip')
      if (!zipFile && source.size > maxBytes) throw Error('JSON exceeds the size limit.')
      const data = await checkPhotos(parseBackup(zipFile ? await readPortableZip(source) : await source.text()))
      if (mode === 'merge') {
        setSelected(sections.flatMap((section, i) => section.keys.some((k) => data[k].length) ? [i] : []))
        setPreview(null)
        setMergeError('')
        setMerging(data)
      } else setPending(data)
    } catch {
      setError('Cannot import this backup. Choose a valid LifeOS JSON file or original LifeOS portable ZIP. No changes made.')
    } finally { setBusy(false) }
  }
  function closeMerge() {
    setMerging(null)
    setPreview(null)
    setMergeError('')
  }
  async function reviewMerge() {
    if (!merging || !selected.length) return
    setBusy(true)
    setMergeError('')
    try { setPreview({ base: state, result: await planMerge(state, merging, selected) }) }
    catch (e) { setMergeError(e instanceof Error ? e.message : 'Import preview failed.') }
    finally { setBusy(false) }
  }
  async function commitMerge() {
    if (!preview || busy) return
    setBusy(true)
    try {
      const ok = await write((d) => {
        if (original(d) !== preview.base) throw Error('Local data changed. Reopen the import and review it again.')
        Object.assign(d, preview.result.next)
      })
      if (ok) {
        setMessage(`Import complete: ${preview.result.added} records added, ${preview.result.skipped} unchanged, ${preview.result.images} images imported.`)
        closeMerge()
      } else { setPreview(null); setMergeError('Import was not saved. No partial import was committed.') }
    } finally { setBusy(false) }
  }
  const reset = pending === 'reset'
  function close() {
    setAck(false)
    setPending(null)
    setError('')
  }
  async function replace() {
    if (!pending || !ack || busy) return
    setBusy(true)

    if (await write((d) => Object.assign(d, reset ? blank() : pending), false, { clearNotebookRecovery: true })) {
      clearNoteDrafts()
      setMessage(reset ? 'Local data reset.' : 'Backup restored.')
      close()
    }
    setBusy(false)
  }
  return (
    <section className="data-settings-block" aria-label="Local data">
      <div className="data-settings-grid">
        <section className="surface panel">
          <h2>Export</h2>
          <small>
            {state.assets.length} images ·{' '}
            {(state.assets.reduce((n, a) => n + a.blob.size, 0) / 1048576).toFixed(2)} MiB stored locally
          </small>
          <p className="hint">
            Full backups include saved records, local images and unexpired Trash, including notes and their images. They do not include temporary Notebook recovery drafts. Full restore or reset clears recovery drafts. JSON files are unencrypted. Keep a copy before clearing
            browser data.
          </p>
          <div className="data-actions">
            <button className="button" onClick={backup}>
              <Download aria-hidden />
              Export JSON
            </button>
            <label>CSV table <select value={table} onChange={(e) => setTable(e.target.value as typeof table)}>{tables.map((t) => <option key={t}>{t}</option>)}</select></label>
            <button className="button" onClick={() => download(new Blob([csvTable(state, table)], { type: 'text/csv;charset=utf-8' }), 'LifeOS-' + table + '.csv')}>Export CSV</button>
            <button className="button" onClick={() => download(new Blob([notebookMarkdown(state)], { type: 'text/markdown;charset=utf-8' }), 'LifeOS-notebook.md')}>Notebook as Markdown</button>
            <button className="button" disabled={exporting} onClick={() => void zip()}>{exporting ? 'Preparing ZIP…' : 'Export complete ZIP'}</button>
          </div>
          <p className="hint">ZIP includes the complete JSON backup, images, Markdown and a checksum manifest. Standalone Markdown uses relative image links. Extract the ZIP to keep the images alongside it. Formatting is simplified.</p>
        </section>
        <section className="surface panel">
          <h2>Import a LifeOS backup</h2>
          <p className="hint">Restore a complete backup, or choose specific sections to bring into this planner. Use a full restore to carry Trash entries.</p>
          <div className="data-actions">
            <input
              hidden
              ref={file}
              type="file"
              accept="application/json,.json,application/zip,.zip"
              aria-label="Choose backup"
              onChange={(e) => {
                const source = e.target.files?.[0]
                e.target.value = ''
                if (source) void read(source)
              }}
            />
            <button className="button" disabled={busy} onClick={() => { importMode.current = 'replace'; file.current?.click() }}>
              <Upload aria-hidden />
              Import JSON
            </button>
            <button className="button" disabled={busy} onClick={() => { importMode.current = 'replace'; file.current?.click() }}>Restore ZIP</button>
            <button className="button" disabled={busy} onClick={() => { importMode.current = 'merge'; file.current?.click() }}>Selective import</button>
          </div>
          <ol className="data-import-steps" aria-label="Selective import steps">
            <li><strong>Choose a file</strong><small>Upload a LifeOS JSON or original LifeOS ZIP.</small></li>
            <li><strong>Check the backup</strong><small>LifeOS validates the file before showing its sections.</small></li>
            <li><strong>Choose what to move</strong><small>Review sections, duplicates and conflicts.</small></li>
            <li><strong>Confirm the import</strong><small>See what was added or unchanged.</small></li>
          </ol>
          <button className="text-button danger" disabled={busy} onClick={() => setPending('reset')}>Reset local data</button>
        </section>
      </div>
      <p role="status">{message}</p>
      {merging && (
        <Dialog title="Selective import" onDismiss={() => { if (!busy) closeMerge() }}>
          <p className="hint">1 · File chosen → 2 · Validated → 3 · Select and review → 4 · Import report</p>
          {!preview ? <>
            <p>Choose sections. Include related projects, products, recipes or tasks when imported records depend on them. Your current preferences stay unchanged.</p>
            {sections.map((section, i) => <label className="choice" key={section.label}>
              <input type="checkbox" checked={selected.includes(i)} disabled={busy} onChange={(e) => setSelected((old) => e.target.checked ? [...old, i] : old.filter((n) => n !== i))} />
              {section.label} ({section.keys.reduce((sum, k) => sum + merging[k].length, 0)})
            </label>)}
            <p className="hint">Matching IDs with different contents block the import. Identical records are skipped. No changes occur during preview.</p>
            <div className="actions"><button className="button" disabled={busy} onClick={closeMerge}>Cancel</button><button className="button dark" disabled={busy || !selected.length} onClick={() => void reviewMerge()}>{busy ? 'Checking…' : 'Review import'}</button></div>
          </> : <>
            <p>{preview.result.added} records to add · {preview.result.skipped} identical records to skip · {preview.result.images} images to add.</p>
            <p>No existing records will be replaced.</p>
            <div className="actions"><button className="button" disabled={busy} onClick={() => setPreview(null)}>Back</button><button className="button dark" disabled={busy} onClick={() => void commitMerge()}>{busy ? 'Importing…' : 'Import selected sections'}</button></div>
          </>}
          {mergeError && <p role="alert">{mergeError}</p>}
        </Dialog>
      )}
      {pending && (
        <Dialog title={reset ? 'Reset local data?' : 'Replace local data?'} onDismiss={() => { if (!busy) close() }}>
          <p>
            {reset
              ? 'This permanently removes all planner records, images, Trash, unsaved recovery drafts and preferences from this browser. Export a backup first if you need a copy.'
              : 'Replace all planner records, images, preferences and Trash and clear recovery drafts? The backup includes ' +
                pending.tasks.length +
                ' task definitions and ' +
                pending.logs.length +
                ' task records, ' +
                pending.events.length +
                ' events, ' +
                pending.projects.length +
                ' projects and ' +
                pending.habits.length +
                ' routines, ' +
                pending.checks.length +
                ' care records and ' +
                pending.products.length +
                ' products, ' +
                pending.lists.length +
                ' lists, ' +
                pending.items.length +
                ' items, ' +
                pending.recipes.length +
                ' recipes, ' +
                pending.meals.length +
                ' meals, ' +
                pending.notes.length +
                ' notes, ' +
                pending.folders.length +
                ' folders and ' +
                pending.assets.length +
                ' images?'}
          </p>
          <button className="text-button" onClick={backup}>
            Download current backup
          </button>
          <label className="choice">
            <input type="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)} />I saved my
            backup or knowingly choose to continue without one.
          </label>
          <div className="actions">
            <button className="button" disabled={busy} onClick={close}>
              Cancel
            </button>
            <button className="button dark" disabled={!ack || busy} onClick={() => void replace()}>
              {reset ? 'Confirm reset' : 'Replace data'}
            </button>
          </div>
          {error && <p role="alert">{error}</p>}
        </Dialog>
      )}
    </section>
  )
}
