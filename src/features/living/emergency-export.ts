import type { JSONContent } from '@tiptap/core'
import type { Asset } from '../../db/living'
import { checkDocument } from '../../db/document'
import { encode } from '../../db/assets'

/** Export the editor snapshot without making success depend on every image. */
export async function emergencyExport(
  noteId: string, doc: JSONContent, media: ReadonlyMap<string, Asset>,
  encodeImage: (blob: Blob) => Promise<string> = encode,
) {
  const ids = [...new Set(checkDocument(doc).images)]
  const assets: { id: string; data: string }[] = []
  const missingAssets: { id: string; reason: 'unavailable' | 'encoding failed' }[] = []
  // Sequential reads limit simultaneous temporary base64 allocations.
  for (const id of ids) {
    const asset = media.get(id)
    if (!asset) {
      missingAssets.push({ id, reason: 'unavailable' })
      continue
    }
    try {
      const data = await encodeImage(asset.blob)
      if (!/^data:image\/(jpeg|png);base64,[A-Za-z0-9+/]+={0,2}$/.test(data)) throw Error('Invalid image payload')
      assets.push({ id, data })
    } catch {
      missingAssets.push({ id, reason: 'encoding failed' })
    }
  }
  const format = missingAssets.length === 0 ? 'LifeOS emergency note recovery'
    : assets.length ? 'LifeOS emergency note recovery (partial images)'
    : 'LifeOS emergency note recovery (document only)'
  return { format, version: 1, noteId, doc, assets, missingAssets }
}
