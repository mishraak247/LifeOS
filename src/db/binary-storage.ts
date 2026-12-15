import type { Asset } from './living'
import type { NotebookDraft } from './notebook-drafts'

// WebKit ephemeral/private contexts may reject Blob values in IndexedDB.
// Store raw bytes at the database boundary; retain the existing Blob API,
// image validation, portable backup encoding, IDs and transaction semantics.
export type BufferedAsset = { id: string; mime: string; bytes: ArrayBuffer }
export type StoredAsset = Asset | BufferedAsset
export type StoredDraft = Omit<NotebookDraft,'assets'> & {assets: StoredAsset[]}

export async function bufferAsset(asset: Asset): Promise<BufferedAsset> {
  const bytes = await asset.blob.arrayBuffer()
  if (bytes.byteLength !== asset.blob.size) throw Error('Could not read all image bytes.')
  return {id:asset.id,mime:asset.blob.type,bytes}
}

export function decodeAsset(row: StoredAsset): Asset {
  if ('blob' in row) return {id:row.id,blob:row.blob}
  if (!(row.bytes instanceof ArrayBuffer) || row.bytes.byteLength<1 ||
      row.bytes.byteLength>10485760 || !['image/png','image/jpeg'].includes(row.mime))
    throw Error('Invalid local image storage.')
  return {id:row.id,blob:new Blob([row.bytes],{type:row.mime})}
}

export function decodeDraft(row: StoredDraft): NotebookDraft {
  return {...row,assets:row.assets.map(decodeAsset)}
}
