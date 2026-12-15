import type { Asset } from './living'
import type { Product, Planner } from './schema'
export function unpack(id: string, value: string): Asset {
  const match = /^data:(image\/jpeg|image\/png);base64,([A-Za-z0-9+/]+={0,2})$/.exec(value)
  if (!match || !match[1] || !match[2] || match[2].length > 14 * 1024 * 1024) throw Error('Invalid photo.')
  const bytes = Uint8Array.from(atob(match[2]), (c) => c.charCodeAt(0))
  const signature = String.fromCharCode(...bytes.slice(0, 8))
  if (match[1] === 'image/jpeg' ? !signature.startsWith('\xff\xd8\xff') : signature !== '\x89PNG\r\n\x1a\n') throw Error('Invalid photo signature.')
  if (bytes.length > 10485760) throw Error('Image too large.')
  return { id, blob: new Blob([bytes], { type: match[1] }) }
}
export function migratePhotos(products: Product[]) {
  const assets: Asset[] = []
  for (const p of products)
    if (p.photo) {
      const id = crypto.randomUUID()
      assets.push(unpack(id, p.photo))
      p.photo = id
    }
  return assets
}
export function encode(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
}
export async function checkPhotos(s: Planner) {
  for (const { blob } of s.assets) {
    const img = await createImageBitmap(blob)
    const invalid = Math.max(img.width, img.height) > 2048
    img.close()
    if (invalid) throw Error('Image too large.')
  }
  return s
}
export async function compress(file: File): Promise<Asset> {
  if (file.size > 10485760 || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw Error()
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer())
  const key = String.fromCharCode(...bytes)
  if (
    file.type === 'image/jpeg'
      ? !key.startsWith('\xff\xd8\xff')
      : file.type === 'image/png'
        ? !key.startsWith('\x89PNG\r\n\x1a\n')
        : !key.startsWith('RIFF') || !key.endsWith('WEBP')
  )
    throw Error()
  const img = await createImageBitmap(file)
  try {
    if (img.width * img.height > 40000000 || Math.max(img.width, img.height) > 10000) throw Error()
    const canvas = document.createElement('canvas')
    const scale = Math.min(1, 1600 / Math.max(img.width, img.height))
    canvas.width = Math.max(1, img.width * scale)
    canvas.height = Math.max(1, img.height * scale)
    const ctx = canvas.getContext('2d', { willReadFrequently: file.type !== 'image/jpeg' })
    if (!ctx) throw Error('Image conversion unavailable.')
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
    const pixels = file.type === 'image/jpeg' ? null : ctx.getImageData(0, 0, canvas.width, canvas.height).data
    let transparent = false
    if (pixels) for (let i = 3; i < pixels.length; i += 4) if (pixels[i] !== 255) { transparent = true; break }
    const blob = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(Error())), transparent ? 'image/png' : 'image/jpeg', 0.84),
    )
    if (blob.size > 10485760) throw Error('Converted image too large.')
    return { id: crypto.randomUUID(), blob }
  } finally {
    img.close()
  }
}

// Fast route changes can detach a node before Chromium has read its Blob.
// Release the URL after the pending read settles, with a fallback for abandoned loads.
export function attachImage(element: HTMLImageElement, blob: Blob) {
  const url = URL.createObjectURL(blob)
  element.src = url
  return () => {
    const release = () => URL.revokeObjectURL(url)
    if (element.complete) release()
    else {
      const timeout = window.setTimeout(release, 30000)
      void element
        .decode()
        .catch(() => undefined)
        .finally(() => {
          window.clearTimeout(timeout)
          release()
        })
    }
  }
}
