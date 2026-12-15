import react from '@vitejs/plugin-react'
import { gzipSync } from 'node:zlib'
import type { Plugin } from 'vite'
import { defineConfig } from 'vitest/config'

// Restrict the static build. Development needs Vite's HMR socket and injected styles.
const policy = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "connect-src 'none'",
  "worker-src 'self'",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ')

// Report the actual static import closure rather than the largest individual
// file: shared chunks are counted once and lazy imports are excluded.
function measureBundle(): Plugin {
  return {
    name:'lifeos-bundle-metrics',
    apply:'build',
    generateBundle(_options,bundle) {
      const initial=new Set<string>()
      function visit(name:string) {
        const chunk=bundle[name]
        if(initial.has(name)||!chunk||chunk.type!=='chunk')return
        initial.add(name)
        chunk.imports.forEach(visit)
      }
      const chunks=Object.values(bundle).filter(entry=>entry.type==='chunk')
      chunks.filter(chunk=>chunk.isEntry).forEach(chunk=>visit(chunk.fileName))
      const measure=(names:Set<string>)=>chunks.filter(chunk=>names.has(chunk.fileName)).reduce((sum,chunk)=>({bytes:sum.bytes+Buffer.byteLength(chunk.code),gzip:sum.gzip+gzipSync(chunk.code).byteLength}),{bytes:0,gzip:0})
      const all=new Set(chunks.map(chunk=>chunk.fileName))
      const first=measure(initial), total=measure(all)
      console.log('LifeOS bundle metrics: '+JSON.stringify({initialChunks:initial.size,totalChunks:all.size,initialBytes:first.bytes,initialGzipBytes:first.gzip,totalBytes:total.bytes,totalGzipBytes:total.gzip}))
    },
  }
}

export default defineConfig(({ command }) => ({
  base: './',
  plugins: [
    react(),
    measureBundle(),
    {
      name: 'lifeos-static-policy',
      transformIndexHtml() {
        return command === 'build'
          ? [
              {
                tag: 'meta',
                attrs: {
                  'http-equiv': 'Content-Security-Policy',
                  content: policy,
                },
                injectTo: 'head-prepend' as const,
              },
            ]
          : []
      },
    },
  ],
  build: {
    assetsInlineLimit: (file) => file.endsWith('.svg'),
    license: { fileName: 'JS-LICENSES.md' },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['tests/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    clearMocks: true,
  },
}))
