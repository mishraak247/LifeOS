import type { Asset } from './living'

export type NotebookDraft = { noteId: string; owner: string; stamp: string; base: string; body: string; assets: Asset[] }
export type NotebookDraftEpoch = { global: string; note: string }

const mib = 1024 * 1024
export const maxNotebookDrafts = 32
export const maxNotebookDraftBytes = 20 * mib
export const maxNotebookDraftTotal = 40 * mib
export const validNotebookDraftKey = (x: unknown): x is string => typeof x === 'string' && x.length > 0 && x.length <= 128

export function notebookDraftBytes(value: unknown): number {
  if (!value || typeof value !== 'object') return Infinity
  const d = value as Partial<NotebookDraft>
  if (!validNotebookDraftKey(d.noteId) || !validNotebookDraftKey(d.owner) || !validNotebookDraftKey(d.stamp) ||
    typeof d.base !== 'string' || d.base.length > 256 * 1024 || typeof d.body !== 'string' ||
    d.body.length > 256 * 1024 || !Array.isArray(d.assets) || d.assets.length > 16) return Infinity
  try {
    for (const source of [d.base, d.body]) {
      const doc: unknown = JSON.parse(source)
      if (!doc || typeof doc !== 'object' || !('type' in doc) || doc.type !== 'doc') return Infinity
    }
  } catch { return Infinity }
  const seen = new Set<string>()
  let bytes = 2 * (d.noteId.length + d.owner.length + d.stamp.length + d.base.length + d.body.length)
  for (const a of d.assets) {
    if (!a || !validNotebookDraftKey(a.id) || seen.has(a.id) || !(a.blob instanceof Blob) ||
      !['image/png', 'image/jpeg'].includes(a.blob.type) || !a.blob.size || a.blob.size > 10 * mib) return Infinity
    seen.add(a.id)
    bytes += a.blob.size + 2 * a.id.length
  }
  return bytes
}
