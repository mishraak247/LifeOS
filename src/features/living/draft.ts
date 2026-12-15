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
export function readDraft(id: string) {
  try { return decodeDraft(localStorage.getItem(prefix+id)) } catch { return undefined }
}
export function storeDraft(id: string, draft: NoteDraft) {
  try {
    const raw = JSON.stringify(draft)
    const old = readDraft(id)
    if (raw.length > max || (old && old.owner !== draft.owner)) return false
    localStorage.setItem(prefix+id,raw)
    return true
  } catch { return false }
}
export function removeDraft(id: string, expected: NoteDraft) {
  try {
    const old = readDraft(id)
    if (old && old.owner === expected.owner && old.body === expected.body && old.base === expected.base) localStorage.removeItem(prefix+id)
  } catch { /* storage may be disabled */ }
}
export function clearNoteDrafts() {
  try { for(let i=localStorage.length-1;i>=0;i--){const key=localStorage.key(i);if(key?.startsWith(prefix))localStorage.removeItem(key)} } catch { /* storage may be disabled */ }
}

export function deleteNoteDraft(id: string) {
  try { localStorage.removeItem(prefix+id) } catch { /* storage may be disabled */ }
}
