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
import { readDraft, storeDraft, removeDraft, type NoteDraft } from './draft'
import type { Note, Asset } from '../../db/living'
export function Paper({ note }: { note: Note }) {
  const { state, write, setError } = usePlanner()
  const host = useRef<HTMLDivElement>(null),
    file = useRef<HTMLInputElement>(null),
    retrySave = useRef<() => void>(() => undefined),
    [editor, bind] = useState<Editor>(),
    [status, report] = useState('Saved'),
    [recovery, setRecovery] = useState(() => readDraft(note.id)),
    [draftStatus, setDraftStatus] = useState(''),
    [, paint] = useState(0)
  const [session] = useState(() => ({
    note,
    write,
    media: new Map(state.assets.map((a) => [a.id, a])),
    version: 0,
    owner: crypto.randomUUID(),
    base: JSON.stringify(note.doc),
    savedImages: new Set(state.assets.map(a=>a.id)),
  }))
  useEffect(() => {
    const element = host.current
    if (!element) return
    let timer = 0,
      pending: JSONContent | undefined
    let dirty = false
    let saving = false
    let journal: NoteDraft | undefined
    function saveDraft(doc: JSONContent) {
      try {
        // Unsaved image blobs cannot be recovered from the journal. Do not claim otherwise.
        if (checkDocument(doc).images.some(id=>!session.savedImages.has(id))) { setDraftStatus('Draft recovery unavailable until new images save.'); return }
        const entry = {owner:session.owner,base:session.base,body:JSON.stringify(doc)}
        if (storeDraft(session.note.id,entry)) { journal=entry; setDraftStatus('Local recovery copy available.') }
        else setDraftStatus('Recovery copy unavailable (storage limit or another draft).')
      } catch { setDraftStatus('Recovery copy unavailable.') }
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
      const savedJournal = journal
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
            for (const id of checkDocument(doc).images) session.savedImages.add(id)
            if(savedJournal) removeDraft(session.note.id,savedJournal)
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
    window.addEventListener('pagehide', flush)
    window.addEventListener('beforeunload', warn)
    return () => {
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
  function restoreDraft() {
    if (!recovery || !editor) return
    if(JSON.stringify(readDraft(note.id))!==JSON.stringify(recovery)){setError('Recovery copy changed. Reopen this note to review it.');return}
    if (JSON.stringify(note.doc)!==recovery.base || JSON.stringify(editor.getJSON())!==JSON.stringify(note.doc)) { setError('Saved note or current editor differs from the draft base. Download the draft instead.'); return }
    try {
      const doc = JSON.parse(recovery.body) as JSONContent
      const info = checkDocument(doc)
      if(info.images.some(id=>!state.assets.some(a=>a.id===id))) throw Error('Missing image')
      removeDraft(note.id,recovery)
      if (!editor.commands.setContent(doc,{emitUpdate:true,errorOnInvalidContent:true})) throw Error('Invalid document')
      setRecovery(undefined)
    } catch { storeDraft(note.id,recovery); setError('Draft could not be restored safely.') }
  }
  function downloadDraft() {
    if(!recovery)return
    const url=URL.createObjectURL(new Blob([recovery.body],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='LifeOS-note-draft.json';a.click();window.setTimeout(()=>URL.revokeObjectURL(url),30000)
  }
  const href = editor?.getAttributes('link').href
  return (
    <>
      {recovery && <div className="surface panel"><p>A local recovery draft exists. Review before applying; a changed saved note will not be overwritten.</p><div className="flow"><button className="button" onClick={restoreDraft} disabled={!editor}>Recover draft</button><button className="button" onClick={downloadDraft}>Download draft JSON</button><button className="button" onClick={()=>{if(confirm('Discard this recovery copy?')){removeDraft(note.id,recovery);setRecovery(undefined)}}}>Discard draft</button></div></div>}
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
        <small role="status">{status} {draftStatus}</small>
        {status === 'Save failed' && <button className="button" onClick={() => retrySave.current()}>Retry save</button>}
      </div>
    </>
  )
}
