// A bounded, best-effort text draft journal, separate from canonical note data.
// Drafts are unencrypted local browser data and never silently applied.
const prefix = 'lifeos:note-draft:'
const max = 256 * 1024
export type NoteDraft = { owner: string; base: string; body: string }
export function decodeDraft(raw: string | null): NoteDraft | undefined {
  if (!raw || raw.length > max) return undefined
  try {
    const value: unknown = JSON.parse(raw)
    if (!value || typeof value !== 'object') return undefined
    const {owner, base, body} = value as Partial<NoteDraft>
    if (typeof owner !== 'string' || !owner || typeof base !== 'string' || typeof body !== 'string') return undefined
    return {owner,base,body}
  } catch { return undefined }
}
const keyFor = (id: string, owner: string) => prefix+id+':'+encodeURIComponent(owner)
function keysFor(id: string) {
  const base=prefix+id, keys:string[]=[]
  for(let i=0;i<localStorage.length;i++){
    const key=localStorage.key(i)
    if(key&&(key===base||key.startsWith(base+':')))keys.push(key)
  }
  return keys
}
export function readDrafts(id: string) {
  try {
    const rows=new Map<string,NoteDraft>()
    for(const key of keysFor(id)){
      const row=decodeDraft(localStorage.getItem(key))
      if(row&&(!rows.has(row.owner)||key===keyFor(id,row.owner)))rows.set(row.owner,row)
    }
    return [...rows.values()]
  } catch {return []}
}
export function readDraft(id: string, owner?:string) {
  return readDrafts(id).find(d=>owner===undefined||d.owner===owner)
}
export function storeDraft(id:string,draft:NoteDraft) {
  try {
    const raw=JSON.stringify(draft)
    if(!decodeDraft(raw))return false
    localStorage.setItem(keyFor(id,draft.owner),raw)
    if(decodeDraft(localStorage.getItem(prefix+id))?.owner===draft.owner)localStorage.removeItem(prefix+id)
    return true
  } catch {return false}
}
export function removeDraft(id:string,expected:NoteDraft) {
  try {
    for(const key of [keyFor(id,expected.owner),prefix+id]){
      const old=decodeDraft(localStorage.getItem(key))
      if(old&&old.owner===expected.owner&&old.body===expected.body&&old.base===expected.base)localStorage.removeItem(key)
    }
  } catch { /* storage may be disabled */ }
}
export function clearNoteDrafts() {
  try { for(let i=localStorage.length-1;i>=0;i--){const key=localStorage.key(i);if(key?.startsWith(prefix))localStorage.removeItem(key)} } catch { /* storage may be disabled */ }
}

export function deleteNoteDraft(id: string) {
  try { for(const key of keysFor(id))localStorage.removeItem(key) } catch { /* storage may be disabled */ }
}
