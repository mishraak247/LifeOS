import { insertNoteCopy, prepareNoteCopy } from './save-note-copy'
import { useEffect, useRef, useState } from 'react'
import { Editor, type JSONContent } from '@tiptap/core'
import Image from '@tiptap/extension-image'
import {
  Bold,
  Italic,
  Underline,
  Strikethrough,
  Heading1,
  Heading2,
  List,
  ListOrdered,
  ListChecks,
  Quote,
  Code,
  Table,
  Link,
  ImagePlus,
  Undo,
  Redo,
} from 'lucide-react'
import { usePlanner } from '../../app/planner'
import { attachImage, compress } from '../../db/assets'
import { checkDocument, safeLink, textExtensions } from '../../db/document'
import { readDraft, readDrafts, removeDraft, type NoteDraft } from './draft'
import { emergencyExport } from './emergency-export'
import type { Note, Asset } from '../../db/living'
import type { NotebookDraft, NotebookDraftEpoch } from '../../db/notebook-drafts'
export function Paper({ note, onSavedCopy }: { note: Note; onSavedCopy: (id: string) => void }) {
  const { state, write, setError, db } = usePlanner()
  const host = useRef<HTMLDivElement>(null),
    file = useRef<HTMLInputElement>(null),
    retrySave = useRef<() => void>(() => undefined),
    [editor, bind] = useState<Editor>(),
    [status, report] = useState('Saved'),
    [recoveries, setRecoveries] = useState(() => readDrafts(note.id)),
    recovered = useRef<NoteDraft | undefined>(undefined),
    recoveredImage = useRef<NotebookDraft | undefined>(undefined),
    recovering = useRef(false),
    [restoring, setRestoring] = useState(false),
    [imageDrafts, setImageDrafts] = useState<NotebookDraft[]>([]),
    [recoveryReadError, setRecoveryReadError] = useState(false),
    [draftStatus, setDraftStatus] = useState(''),
    [exportStatus, setExportStatus] = useState(''),
    [exporting, setExporting] = useState(false),
    copyBusy = useRef(false),
    [copying, setCopying] = useState(false),
    [, paint] = useState(0)
  const [session] = useState(() => ({
    note,
    write,
    db,
    epoch: undefined as Promise<NotebookDraftEpoch | undefined> | undefined,
    media: new Map(state.assets.map((a) => [a.id, a])),
    version: 0,
    owner: crypto.randomUUID(),
    base: JSON.stringify(note.doc),
  }))
  useEffect(() => {
    let active = true
    let reading = 0
    const refresh = () => {
      const run = ++reading
      void db.listNotebookDrafts(note.id).then(rows => {
        if (active && run === reading) {
          setImageDrafts(rows.filter(row => row.owner !== session.owner))
          setRecoveryReadError(false)
        }
      }).catch(() => { if (active && run === reading) setRecoveryReadError(true) })
    }
    const timer = window.setTimeout(refresh, 0)
    window.addEventListener('focus', refresh)
    return () => {
      active = false
      window.clearTimeout(timer)
      window.removeEventListener('focus', refresh)
    }
  }, [db, note.id, session.owner])
  useEffect(() => {
    const element = host.current
    if (!element) return
    let timer = 0,
      pending: JSONContent | undefined
    let dirty = false
    let saving = false
    let imageJournal: NotebookDraft | undefined
    let stageSequence = 0
    let mounted = true
    let stagingTail: Promise<void> = Promise.resolve()
    session.epoch ??= new Promise(resolve => window.setTimeout(() => {
      void session.db.getNotebookEpoch(session.note.id).then(resolve, () => resolve(undefined))
    }, 0))
    function discardStaged(entry: NotebookDraft | undefined) {
      if (!entry) return
      stagingTail = stagingTail.then(async () => {
        await session.db.dropNotebookDraft(entry.noteId, entry.owner, entry.stamp)
      }).catch(() => { if (mounted) setRecoveryReadError(true) })
    }
    function saveDraft(doc: JSONContent) {
      const stage = ++stageSequence
      const unavailable = 'Latest recovery copy unavailable. Download unsaved changes before closing.'
      try {
        // Keep a self-contained draft even if another tab later removes a
        // canonical image and the planner prunes its now-unreferenced asset.
        // Existing per-draft and total staging limits still apply.
        const ids = [...new Set(checkDocument(doc).images)]
        const entry = { owner: session.owner, base: session.base, body: JSON.stringify(doc) }
        const assets = ids.map(id => session.media.get(id))
        if (!assets.every(asset => asset !== undefined)) { setDraftStatus(unavailable); return }
        const snapshot = { ...entry, noteId: session.note.id, stamp: crypto.randomUUID(), assets }
        imageJournal = snapshot
        setDraftStatus(ids.length ? 'Staging images locally. Keep the editor open until recovery is confirmed.' : 'Staging recovery copy locally.')
        stagingTail = stagingTail.then(async () => {
          if (stage !== stageSequence) return
          const epoch = await session.epoch
          const ok = !!epoch && await session.db.stageNotebookDraft(snapshot, epoch)
          if (mounted && stage === stageSequence && dirty)
            setDraftStatus(ok ? (ids.length ? 'Local recovery copy with images available.' : 'Local recovery copy available.') : unavailable)
        }).catch(() => {
          if (mounted && stage === stageSequence && dirty) setDraftStatus(unavailable)
        })
      } catch { setDraftStatus(unavailable) }
    }
    function warn(event: BeforeUnloadEvent) {
      if (!dirty) return
      event.preventDefault()
      event.returnValue = ''
    }
    function flush() {
      window.clearTimeout(timer)
      const doc = pending
      if (!doc || saving) return
      saving = true
      pending = undefined
      const version = ++session.version
      const savedImage = imageJournal
      const baseAtWrite = session.base
      void session
        .write((s) => {
          const n = s.notes.find((x) => x.id === session.note.id)
          if (!n || n.trash) throw Error('Note unavailable.')
          if (JSON.stringify(n.doc) !== baseAtWrite) throw Error('The saved note has changed. Copy your edits before reloading.')
          n.doc = doc
          n.updated = new Date().toISOString()
          const ids = new Set(s.assets.map((a) => a.id))
          for (const a of session.media.values()) if (!ids.has(a.id)) s.assets.push(a)
        })
        .then((ok) => {
          saving = false
          if (!ok && !pending) pending = doc
          if (ok) {
            session.base=JSON.stringify(doc)
            discardStaged(savedImage)
            if(imageJournal === savedImage) imageJournal = undefined
            if(recoveredImage.current?.body === JSON.stringify(doc)) {
              const restored = recoveredImage.current
              discardStaged(restored)
              recoveredImage.current = undefined
              if (mounted) setImageDrafts(rows => rows.filter(row => row.stamp !== restored.stamp || row.owner !== restored.owner))
            }
            if(recovered.current?.body===JSON.stringify(doc)){
              removeDraft(session.note.id,recovered.current)
              recovered.current=undefined
              setRecoveries(readDrafts(session.note.id).filter(d=>d.owner!==session.owner))
            }
            if(pending) saveDraft(pending)
          }
          if (version === session.version) {
            dirty = !ok
            if (!ok && !pending) pending = doc
            report(ok ? 'Saved' : 'Save failed')
            if(ok) setDraftStatus('')
          }
          if(ok && pending) { dirty=true; flush() }
          else if(!ok && pending) report('Save failed')
        })
    }
    retrySave.current = () => {
      if (pending) { report('Saving…'); flush() }
    }
    const LocalImage = Image.extend({
      addNodeView() {
        return ({ node }) => {
          const dom = document.createElement('img'),
            asset = session.media.get(node.attrs.src)
          dom.alt = node.attrs.alt || 'Notebook image'
          const dispose = asset ? attachImage(dom, asset.blob) : undefined
          return { dom, destroy: () => dispose?.() }
        }
      },
    })
    const e = new Editor({
      element,
      extensions: [...textExtensions, LocalImage],
      injectCSS: false,
      content: session.note.doc,
      editorProps: {
        attributes: {
          'aria-label': 'Note body',
          role: 'textbox',
          'aria-multiline': 'true',
        },
        handleDOMEvents: {
          paste: (view, event) => {
            event.preventDefault()
            const text = event.clipboardData?.getData('text/plain')
            if (text) view.dispatch(view.state.tr.insertText(text))
            return true
          },
          drop: (_, event) => {
            event.preventDefault()
            return true
          },
        },
      },
      onTransaction: () => paint((v) => v + 1),
      onUpdate: ({ editor }) => {
        session.version++
        dirty = true
        report('Saving…')
        pending = editor.getJSON()
        saveDraft(pending)
        window.clearTimeout(timer)
        timer = window.setTimeout(flush, 280)
      },
      onBlur: flush,
    })
    bind(e)
    function refresh(event:StorageEvent){
      if(event.key===null||event.key.startsWith('lifeos:note-draft:'))setRecoveries(readDrafts(session.note.id).filter(d=>d.owner!==session.owner))
    }
    window.addEventListener('storage',refresh)
    window.addEventListener('pagehide', flush)
    window.addEventListener('beforeunload', warn)
    return () => {
      mounted = false
      window.removeEventListener('storage',refresh)
      window.removeEventListener('pagehide', flush)
      window.removeEventListener('beforeunload', warn)
      flush()
      retrySave.current = () => undefined
      e.destroy()
    }
  }, [session])
  const chain = () => editor!.chain().focus()
  const actions: [string, typeof Bold, () => void, string?][] = [
    ['Undo', Undo, () => chain().undo().run()],
    ['Redo', Redo, () => chain().redo().run()],
    ['Heading 1', Heading1, () => chain().toggleHeading({ level: 1 }).run()],
    ['Heading 2', Heading2, () => chain().toggleHeading({ level: 2 }).run()],
    ['Bold', Bold, () => chain().toggleBold().run(), 'bold'],
    ['Italic', Italic, () => chain().toggleItalic().run(), 'italic'],
    ['Underline', Underline, () => chain().toggleUnderline().run(), 'underline'],
    ['Strike', Strikethrough, () => chain().toggleStrike().run(), 'strike'],
    ['Bullet list', List, () => chain().toggleBulletList().run(), 'bulletList'],
    ['Numbered list', ListOrdered, () => chain().toggleOrderedList().run(), 'orderedList'],
    ['Checklist', ListChecks, () => chain().toggleTaskList().run(), 'taskList'],
    ['Quote', Quote, () => chain().toggleBlockquote().run(), 'blockquote'],
    ['Code block', Code, () => chain().toggleCodeBlock().run(), 'codeBlock'],
    ['Insert table', Table, () => chain().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()],
    [
      'Link',
      Link,
      () => {
        const href = prompt(
          'Web address (https or http). Clear to unlink.',
          String(editor?.getAttributes('link').href ?? ''),
        )?.trim()
        if (href === undefined) return
        if (!href) chain().extendMarkRange('link').unsetLink().run()
        else if (!safeLink(href)) setError('Enter a valid HTTP or HTTPS address.')
        else if (editor?.state.selection.empty && !editor.isActive('link'))
          chain()
            .insertContent({
              type: 'text',
              text: href,
              marks: [{ type: 'link', attrs: { href } }],
            })
            .run()
        else chain().extendMarkRange('link').setLink({ href }).run()
      },
      'link',
    ],
  ]
  async function insert(f: File) {
    try {
      const a: Asset = await compress(f)
      if (editor && !editor.isDestroyed) {
        session.media.set(a.id, a)
        chain().setImage({ src: a.id, alt: f.name }).run()
      }
    } catch {
      setError('Choose a valid JPEG, PNG or WebP up to 10 MiB and 40 megapixels.')
    }
  }
  async function saveDraftCopy(row: NotebookDraft | NoteDraft) {
    if (copyBusy.current || recovering.current) return
    copyBusy.current = true
    setCopying(true)
    try {
      const cached = 'stamp' in row
        ? (await db.listNotebookDrafts(note.id)).find(draft => draft.owner === row.owner && draft.stamp === row.stamp)
        : undefined
      const latest = 'stamp' in row ? cached : readDraft(note.id, row.owner)
      if (!latest || (!('stamp' in row) && (latest.base !== row.base || latest.body !== row.body)))
        throw Error('This recovery copy changed. Reopen the note to review the latest copy.')
      const copy = await prepareNoteCopy(JSON.parse(latest.body) as JSONContent, note.title, state.assets, cached?.assets ?? [])
      if (await write(draft => insertNoteCopy(draft, copy))) onSavedCopy(copy.note.id)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The Notebook recovery copy could not be saved.')
    } finally { copyBusy.current = false; setCopying(false) }
  }
  function restoreDraft(recovery:NoteDraft) {
    if (!editor || status !== 'Saved' || recovering.current || copyBusy.current) return
    if(JSON.stringify(readDraft(note.id,recovery.owner))!==JSON.stringify(recovery)){setError('Recovery copy changed. Reopen this note to review it.');return}
    if (JSON.stringify(note.doc)!==recovery.base || JSON.stringify(editor.getJSON())!==JSON.stringify(note.doc)) { setError('Saved note or current editor differs from the draft base. Download the draft instead.'); return }
    try {
      const doc = JSON.parse(recovery.body) as JSONContent
      const info = checkDocument(doc)
      if(info.images.some(id=>!state.assets.some(a=>a.id===id))) throw Error('Missing image')
      recovered.current=recovery
      if (!editor.commands.setContent(doc,{emitUpdate:true,errorOnInvalidContent:true})) throw Error('Invalid document')
    } catch { recovered.current=undefined; setError('Draft could not be restored safely.') }
  }
  async function restoreImageDraft(draft: NotebookDraft) {
    if (!editor || status !== 'Saved' || recovering.current || copyBusy.current) return
    // The previously saved document does not describe this pending recovery.
    recovering.current = true
    setRestoring(true)
    try {
      const current = (await db.listNotebookDrafts(note.id)).find(row => row.owner === draft.owner)
      if (!current || current.stamp !== draft.stamp) throw Error('Recovery copy changed. Reopen the note to review it.')
      const canonical = JSON.stringify(note.doc)
      if (canonical !== current.base || JSON.stringify(editor.getJSON()) !== canonical)
        throw Error('Saved note or current editor differs from the draft base. Download this copy instead.')
      const doc = JSON.parse(current.body) as JSONContent
      const imageIds = new Set(checkDocument(doc).images)
      for (const asset of current.assets) {
        if (!imageIds.has(asset.id)) throw Error('Unexpected recovery image.')
        const image = await createImageBitmap(asset.blob)
        const tooLarge = Math.max(image.width, image.height) > 2048
        image.close()
        if (tooLarge) throw Error('Recovery image exceeds the allowed dimensions.')
      }
      const ids = new Set([...state.assets.map(asset => asset.id), ...current.assets.map(asset => asset.id)])
      if ([...imageIds].some(id => !ids.has(id))) throw Error('Recovery image is missing. Download the available content.')
      if (editor.isDestroyed || JSON.stringify(editor.getJSON()) !== canonical) throw Error('The editor changed during recovery.')
      for (const asset of current.assets) if (!session.media.has(asset.id)) session.media.set(asset.id, asset)
      recoveredImage.current = current
      if (!editor.commands.setContent(doc, { emitUpdate: true, errorOnInvalidContent: true })) throw Error('Invalid recovery document.')
    } catch (error) {
      recoveredImage.current = undefined
      setError(error instanceof Error ? error.message : 'Draft could not be restored safely.')
    } finally {
      recovering.current = false
      setRestoring(false)
    }
  }
  async function downloadImageDraft(draft: NotebookDraft) {
    try {
      const media = new Map([...session.media, ...draft.assets.map(a => [a.id, a] as const)])
      const doc = JSON.parse(draft.body) as JSONContent
      const result = await emergencyExport(note.id, doc, media)
      downloadJSON(result, 'LifeOS-staged-note.json')
      setExportStatus(result.missingAssets.length
        ? 'Recovery download requested. The file lists missing images.'
        : 'Recovery download requested with all referenced images.')
    } catch { setError('Recovery copy could not be downloaded.') }
  }
  function downloadJSON(data:unknown,name:string){
    const url=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}))
    const a=document.createElement('a');a.href=url;a.download=name;a.click()
    window.setTimeout(()=>URL.revokeObjectURL(url),30000)
  }
  async function downloadUnsaved(){
    if(!editor||exporting)return
    const doc=editor.getJSON()
    const media=new Map(session.media)
    setExporting(true)
    setExportStatus('')
    try{
      let result
      try {
        result=await emergencyExport(note.id,doc,media)
      } catch {
        downloadJSON({format:'LifeOS emergency note recovery (document only)',version:1,noteId:note.id,doc,assets:[],imageManifestUnavailable:true},'LifeOS-unsaved-note-document.json')
        setExportStatus('Document-only download requested. Image references could not be validated; no images are included.')
        return
      }
      const missing=result.missingAssets.length, included=result.assets.length
      downloadJSON(result,missing?(included?'LifeOS-unsaved-note-partial.json':'LifeOS-unsaved-note-document.json'):'LifeOS-unsaved-note.json')
      setExportStatus(missing
        ? 'Partial download requested: '+included+' image(s) included; '+missing+' image(s) missing. The file lists the missing image IDs. Keep the editor open if you still need those images.'
        : 'Download requested: document and all '+included+' referenced image(s) included. This is not a saved note.')
    } catch {
      setExportStatus('Download could not be prepared. Keep this editor open and retry.')
    } finally {
      setExporting(false)
    }
  }
  function previewDraft(draft:NoteDraft){
    try{return checkDocument(JSON.parse(draft.body) as JSONContent).text.slice(0,240)||'(No text)'}
    catch{return '(Document cannot be previewed)'}
  }
  const textDrafts = imageDrafts.filter(row => row.assets.length === 0)
  const mediaDrafts = imageDrafts.filter(row => row.assets.length > 0)
  function discardRecovery(draft: NotebookDraft) {
    if (!confirm('Discard only this recovery copy?')) return
    void db.dropNotebookDraft(note.id, draft.owner, draft.stamp).then(ok => {
      if (ok) setImageDrafts(rows => rows.filter(row => row.owner !== draft.owner || row.stamp !== draft.stamp))
      else setError('Recovery copy changed. Review the latest copy before discarding.')
    }).catch(() => setError('Recovery copy could not be discarded.'))
  }
  const href = editor?.getAttributes('link').href
  return (
    <>
      {(recoveries.length + textDrafts.length)>0&&<section className="surface panel" aria-label="Notebook recovery drafts">
        <h3>Recovery drafts ({recoveries.length + textDrafts.length})</h3>
        <p>Review each copy before applying. A changed saved note will not be overwritten.</p>
        {recoveries.map((draft,i)=><div key={draft.owner} className="panel">
          <p>Draft {i+1}: {previewDraft(draft)}</p>
          <div className="flow">
            <button className="button" disabled={!editor||restoring||status!=='Saved'} onClick={()=>restoreDraft(draft)}>Recover draft</button>
            <button className="button" disabled={copying || restoring || status !== 'Saved'} onClick={() => void saveDraftCopy(draft)}>Save draft as new note</button>
            <button className="button" onClick={()=>{try{downloadJSON(JSON.parse(draft.body),'LifeOS-note-draft.json')}catch{setError('Invalid recovery document.')}}}>Download draft JSON</button>
            <button className="button" onClick={()=>{if(confirm('Discard only this recovery copy?')){removeDraft(note.id,draft);setRecoveries(readDrafts(note.id).filter(d=>d.owner!==session.owner))}}}>Discard draft</button>
          </div>
        </div>)}
        {textDrafts.map((draft, i) => <div className="panel" key={'local-' + draft.owner}>
          <p>Draft {recoveries.length + i + 1}: {previewDraft(draft)}</p>
          <div className="flow">
            <button className="button" disabled={!editor || restoring || status !== 'Saved'} onClick={() => void restoreImageDraft(draft)}>Recover draft</button>
            <button className="button" disabled={copying || restoring || status !== 'Saved'} onClick={() => void saveDraftCopy(draft)}>Save draft as new note</button>
            <button className="button" onClick={() => void downloadImageDraft(draft)}>Download draft JSON</button>
            <button className="button" onClick={() => discardRecovery(draft)}>Discard draft</button>
          </div>
        </div>)}
      </section>}
      <div className="flow" aria-label="Notebook save and recovery">
        <small className="grow" role="status">{restoring ? 'Restoring image draft…' : status} {draftStatus}</small>
        {status !== 'Saved' && <button className="button" disabled={!editor||exporting} onClick={()=>void downloadUnsaved()}>Download unsaved changes</button>}
        {status === 'Save failed' && <button className="button" onClick={() => retrySave.current()}>Retry save</button>}
      </div>
      {exportStatus&&<p role="status" className="surface panel">{exportStatus}</p>}
      {recoveryReadError && <p role="status">Some recovery records may be unavailable. Keep an emergency download before closing.</p>}
      {mediaDrafts.length > 0 && <section className="surface panel" aria-label="Notebook image recovery drafts">
        <h3>Image recovery drafts ({mediaDrafts.length})</h3>
        <p>Review each copy before applying it. A newer saved note will not be overwritten.</p>
        {mediaDrafts.map((draft, i) => <div className="panel" key={draft.owner}>
          <p>Image draft {i + 1}: {previewDraft(draft)} · {draft.assets.length} staged image(s)</p>
          <div className="flow">
            <button className="button" disabled={!editor || restoring || status !== 'Saved'} onClick={() => void restoreImageDraft(draft)}>Recover image draft</button>
            <button className="button" disabled={copying || restoring || status !== 'Saved'} onClick={() => void saveDraftCopy(draft)}>Save draft as new note</button>
            <button className="button" onClick={() => void downloadImageDraft(draft)}>Download image draft</button>
            <button className="button" onClick={() => discardRecovery(draft)}>Discard image draft</button>
          </div>
        </div>)}
      </section>}
      <div className="format" role="group" aria-label="Text formatting">
        {actions.map(([name, Icon, act, mark]) => (
          <button
            key={name}
            className="icon-button"
            title={name}
            aria-label={name}
            aria-pressed={mark ? !!editor?.isActive(mark) : undefined}
            disabled={!editor}
            onMouseDown={(e) => e.preventDefault()}
            onClick={act}
          >
            <Icon />
          </button>
        ))}
        <button
          className="icon-button"
          title="Insert local image"
          aria-label="Insert local image"
          onClick={() => file.current?.click()}
        >
          <ImagePlus />
        </button>
        <input
          type="file"
          hidden
          ref={file}
          aria-label="Notebook image"
          accept="image/jpeg,image/webp,image/png"
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) void insert(f)
            e.target.value = ''
          }}
        />
        {editor?.isActive('table') && (
          <>
            <button onClick={() => chain().addRowAfter().run()}>+ Row</button>
            <button onClick={() => chain().addColumnAfter().run()}>+ Column</button>
            <button
              onClick={() => {
                if (confirm('Remove table?')) chain().deleteTable().run()
              }}
            >
              Remove table
            </button>
          </>
        )}
        {href && safeLink(href) && (
          <a href={href} target="_blank" rel="noopener noreferrer">
            Open link ↗
          </a>
        )}
      </div>
      <div className="paper-body" ref={host} />
      <div className="flow">
        <small className="grow">Ctrl / ⌘ + B, I, U · Z to undo</small>
      </div>
    </>
  )
}
