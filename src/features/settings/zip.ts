// ZIP32 STORE (no compression). Output only, no arbitrary archive extraction.
// The included backup.json is the canonical restore file. No dependencies added.
const encoder = new TextEncoder()
function crc32(bytes: Uint8Array) {
  let crc = 0xffffffff
  for (const b of bytes) {
    crc ^= b
    for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0)
  }
  return (crc ^ 0xffffffff) >>> 0
}
export function storedZip(files: { name: string; bytes: Uint8Array<ArrayBuffer> }[]) {
  const parts: BlobPart[] = [], directory: Uint8Array<ArrayBuffer>[] = []
  let offset = 0, centralSize = 0
  if (files.length > 65535) throw Error('Too many files.')
  for (const { name, bytes } of files) {
    if (!/^[A-Za-z0-9._/-]+$/.test(name) || name.split('/').some((p) => !p || p === '.' || p === '..')) throw Error('Invalid archive name.')
    const filename = encoder.encode(name), crc = crc32(bytes)
    const local = new Uint8Array(30 + filename.length), l = new DataView(local.buffer)
    l.setUint32(0, 0x04034b50, true); l.setUint16(4, 20, true); l.setUint16(6, 0x800, true)
    l.setUint16(12, 33, true); l.setUint32(14, crc, true); l.setUint32(18, bytes.length, true); l.setUint32(22, bytes.length, true); l.setUint16(26, filename.length, true)
    local.set(filename, 30)
    const entry = new Uint8Array(46 + filename.length), e = new DataView(entry.buffer)
    e.setUint32(0, 0x02014b50, true); e.setUint16(4, 20, true); e.setUint16(6, 20, true); e.setUint16(8, 0x800, true)
    e.setUint16(14, 33, true); e.setUint32(16, crc, true); e.setUint32(20, bytes.length, true); e.setUint32(24, bytes.length, true); e.setUint16(28, filename.length, true); e.setUint32(42, offset, true)
    entry.set(filename, 46)
    parts.push(local, bytes); directory.push(entry); centralSize += entry.length; offset += local.length + bytes.length
    if (offset + centralSize > 220 * 1024 * 1024) throw Error('ZIP exceeds the 220 MiB export limit.')
  }
  const end = new Uint8Array(22), v = new DataView(end.buffer)
  v.setUint32(0, 0x06054b50, true); v.setUint16(8, files.length, true); v.setUint16(10, files.length, true); v.setUint32(12, centralSize, true); v.setUint32(16, offset, true)
  return new Blob([...parts, ...directory, end], { type: 'application/zip' })
}
export async function portableZip(json: string, assets: { id: string; blob: Blob }[], markdown: string) {
  const files = [{ name: 'backup.json', bytes: encoder.encode(json) }, { name: 'notebook.md', bytes: encoder.encode(markdown) }]
  for (const asset of assets) files.push({ name: `assets/${asset.id}.${asset.blob.type === 'image/png' ? 'png' : 'jpg'}`, bytes: new Uint8Array(await asset.blob.arrayBuffer()) })
  const entries = []
  for (const file of files) {
    const digest = await crypto.subtle.digest('SHA-256', file.bytes)
    entries.push({ name: file.name, size: file.bytes.length, sha256: Array.from(new Uint8Array(digest), (n) => n.toString(16).padStart(2, '0')).join('') })
  }
  files.push({ name: 'manifest.json', bytes: encoder.encode(JSON.stringify({ format: 'LifeOS portable backup', version: 1, created: new Date().toISOString(), entries }, null, 2)) })
  return storedZip(files)
}

// Only accept our own uncompressed ZIP32 format. Never extract paths to disk.
// Limits are checked before allocation; central and local metadata must agree.
export async function readPortableZip(blob: Blob): Promise<string> {
  if (blob.size < 22 || blob.size > 220 * 1024 * 1024) throw Error('Invalid ZIP size.')
  const bytes = new Uint8Array(await blob.arrayBuffer()), v = new DataView(bytes.buffer)
  const end = bytes.length - 22
  const u16 = (p: number) => v.getUint16(p, true), u32 = (p: number) => v.getUint32(p, true)
  const fail = () => { throw Error('Unsupported or corrupt LifeOS ZIP.') }
  if (u32(end) !== 0x06054b50 || u16(end + 4) || u16(end + 6) || u16(end + 20)) fail()
  const count = u16(end + 10), start = u32(end + 16)
  if (!count || count > 5003 || u16(end + 8) !== count || start + u32(end + 12) !== end) fail()
  const files = new Map<string, Uint8Array<ArrayBuffer>>()
  const decoder = new TextDecoder('utf-8', { fatal: true })
  let p = start, local = 0
  for (let i = 0; i < count; i++) {
    if (p + 46 > end || u32(p) !== 0x02014b50 || u16(p + 8) !== 0x800 || u16(p + 10) || u16(p + 30) || u16(p + 32) || u16(p + 34)) fail()
    const len = u16(p + 28), size = u32(p + 24), crc = u32(p + 16), off = u32(p + 42)
    if (!len || len > 100 || p + 46 + len > end || u32(p + 20) !== size || off !== local || off + 30 + len > start) fail()
    const name = decoder.decode(bytes.subarray(p + 46, p + 46 + len))
    if (!/^(backup\.json|notebook\.md|manifest\.json|assets\/[a-zA-Z0-9_-]+\.(?:jpg|png))$/.test(name) || files.has(name)) fail()
    if (u32(off) !== 0x04034b50 || u16(off + 6) !== 0x800 || u16(off + 8) || u32(off + 14) !== crc || u32(off + 18) !== size || u32(off + 22) !== size || u16(off + 26) !== len || u16(off + 28)) fail()
    if (decoder.decode(bytes.subarray(off + 30, off + 30 + len)) !== name) fail()
    const dataStart = off + 30 + len
    local = dataStart + size
    if (local > start || (name === 'backup.json' && size > 100 * 1024 * 1024) || (name === 'manifest.json' && size > 2 * 1024 * 1024)) fail()
    const data = bytes.subarray(dataStart, local)
    if (crc32(data) !== crc) fail()
    files.set(name, data)
    p += 46 + len
  }
  if (p !== end || local !== start || !files.has('backup.json') || !files.has('manifest.json') || !files.has('notebook.md')) fail()
  const manifest: unknown = JSON.parse(decoder.decode(files.get('manifest.json')!))
  if (!manifest || typeof manifest !== 'object' || !('format' in manifest) || manifest.format !== 'LifeOS portable backup' || !('version' in manifest) || manifest.version !== 1 || !('entries' in manifest) || !Array.isArray(manifest.entries) || manifest.entries.length !== files.size - 1) fail()
  const listed = new Set<string>()
  for (const item of (manifest as { entries: unknown[] }).entries) {
    if (!item || typeof item !== 'object' || !('name' in item) || typeof item.name !== 'string' || item.name === 'manifest.json' || listed.has(item.name) || !('size' in item) || !('sha256' in item)) throw Error('Invalid manifest entry.')
    const data = files.get(item.name)
    if (!data || data.length !== item.size) throw Error('Missing archive content.')
    const digest = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', data)), (n) => n.toString(16).padStart(2, '0')).join('')
    if (digest !== item.sha256) throw Error('Backup checksum mismatch.')
    listed.add(item.name)
  }
  return decoder.decode(files.get('backup.json')!)
}
