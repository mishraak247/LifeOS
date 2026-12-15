import type { JSONContent } from '@tiptap/core'
import { checkDocument } from '../../db/document'
import type { Asset, Note } from '../../db/living'
import type { Planner } from '../../db/schema'
import { makeNote } from './templates'

export async function prepareNoteCopy(doc: JSONContent, title: string, active: Asset[], supplied: Asset[]) {
  const ids = new Set(checkDocument(doc).images)
  const imports: Asset[] = []
  const rename = new Map<string, string>(), required = new Map<string, Blob>()
  const canonical = new Map(active.map(a=>[a.id,a.blob])), offered = new Map(supplied.map(a=>[a.id,a.blob]))
  for (const id of ids) {
    const known=canonical.get(id), available=offered.get(id)
    if (!known && !available) throw Error('A recovery image is missing. Download the available content instead.')
    if (known && (!available || known === available)) { required.set(id,known); continue }
    if (!available || available.size < 1 || available.size > 10485760 || !['image/png','image/jpeg'].includes(available.type))
      throw Error('A recovery image is invalid.')
    const decoded=await createImageBitmap(available)
    const ok=Math.max(decoded.width,decoded.height)<=2048
    decoded.close()
    if (!ok) throw Error('A recovery image exceeds the allowed dimensions.')
    const fresh=crypto.randomUUID()
    rename.set(id,fresh)
    imports.push({id:fresh,blob:available})
  }
  function rewrite(node: JSONContent): JSONContent {
    const next = node.type==='image' && typeof node.attrs?.src === 'string' ? rename.get(node.attrs.src) : undefined
    return {...node,...(next?{attrs:{...node.attrs,src:next}}:{}),...(node.content?{content:node.content.map(rewrite)}:{})}
  }
  const note:Note={...makeNote('Blank note'),title:(title.trim()||'Untitled note').slice(0,143)+' (recovered copy)',doc:rewrite(doc)}
  checkDocument(note.doc)
  return {note,imports,required}
}
export function insertNoteCopy(state:Planner,copy:Awaited<ReturnType<typeof prepareNoteCopy>>) {
  if(state.notes.some(n=>n.id===copy.note.id)) throw Error('Could not allocate a new note ID.')
  const active=new Map(state.assets.map(a=>[a.id,a.blob]))
  for(const [id,blob] of copy.required) if(active.get(id)!==blob) throw Error('A referenced image changed while the copy was prepared.')
  if(copy.imports.some(a=>active.has(a.id))) throw Error('Could not allocate a new image ID.')
  state.assets.push(...copy.imports)
  state.notes.push(copy.note)
}
