import { expect, it } from 'vitest'
import { unpack } from './assets'
import { markdown } from '../features/settings/exports'
import { portableZip, readPortableZip } from '../features/settings/zip'
it('accepts PNG and rejects invalid or mismatched image signatures', () => {
  const png = btoa('\x89PNG\r\n\x1a\n')
  expect(unpack('asset', 'data:image/png;base64,' + png).blob.type).toBe('image/png')
  expect(() => unpack('asset', 'data:image/jpeg;base64,' + png)).toThrow()
  expect(() => unpack('asset', 'data:image/svg+xml;base64,' + png)).toThrow()
})
it('emits PNG paths in notebook exports', () => {
  expect(markdown({type:'image',attrs:{src:'asset',alt:'Photo'}}, ()=>'png')).toContain('assets/asset.png')
})
it('round trips a portable ZIP with PNG assets', async () => {
  const blob = new Blob([new Uint8Array([137,80,78,71,13,10,26,10])],{type:'image/png'})
  expect(await readPortableZip(await portableZip('{}',[{id:'asset',blob}],'note'))).toBe('{}')
})
