import { describe, expect, it } from 'vitest'
import { portableZip, readPortableZip, storedZip } from './zip'

describe('portable ZIP restore', () => {
  it('round trips canonical JSON and verifies assets', async () => {
    const json = '{"version":3}'
    const blob = await portableZip(json, [{ id: 'sample', blob: new Blob(['abc']) }], '# Test')
    expect(await readPortableZip(blob)).toBe(json)
  })
  it('rejects corrupted content and truncation', async () => {
    const blob = await portableZip('{}', [], '# Note')
    const bytes = new Uint8Array(await blob.arrayBuffer())
    bytes[41] = 0xff
    await expect(readPortableZip(new Blob([bytes]))).rejects.toThrow()
    await expect(readPortableZip(blob.slice(0, -1))).rejects.toThrow()
  })
  it('rejects duplicate entries and a false manifest', async () => {
    const enc = new TextEncoder()
    const files = [{ name: 'backup.json', bytes: enc.encode('{}') }, { name: 'notebook.md', bytes: enc.encode('') }, { name: 'manifest.json', bytes: enc.encode('{}') }]
    await expect(readPortableZip(storedZip(files))).rejects.toThrow()
    await expect(readPortableZip(storedZip([...files, files[0]!]))).rejects.toThrow()
  })
})
