import react from '@vitejs/plugin-react'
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

export default defineConfig(({ command }) => ({
  base: './',
  plugins: [
    react(),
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
