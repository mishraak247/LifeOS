import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { execFile } from 'node:child_process'
import { extname } from 'node:path'

const address = '127.0.0.1:4173'
const url = 'http://' + address + '/'
const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css',
  '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.txt': 'text/plain; charset=utf-8', '.md': 'text/plain; charset=utf-8',
}
const site = new URL('./site/', import.meta.url)
const server = createServer(async (request, response) => {
  if (request.headers.host !== address || !['GET', 'HEAD'].includes(request.method)) {
    response.writeHead(403).end()
    return
  }
  const path = request.url.split('?')[0]
  const file = path === '/' ? 'index.html' : path.slice(1)
  const type = types[extname(file)]
  if (!type || !/^(?:(?:assets|icons)\/)?[\w-][\w.-]*$/.test(file)) {
    response.writeHead(404).end()
    return
  }
  try {
    const body = await readFile(new URL(file, site))
    response.writeHead(200, {
      'Content-Type': type, 'Cache-Control': 'no-cache', 'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'no-referrer', 'X-Content-Type-Options': 'nosniff',
    }).end(body)
  } catch {
    response.writeHead(404).end()
  }
})
server.on('error', error => {
  console.error(error.code === 'EADDRINUSE'
    ? 'Port 4173 is in use. Close the previous LifeOS server or other program using this port and try again.'
    : error.message)
  process.exitCode = 1
})
await Promise.all(['index.html', 'sw.js', 'manifest.webmanifest'].map(file => readFile(new URL(file, site))))
server.listen(4173, '127.0.0.1', () => {
  console.log('LifeOS is running at', url, 'Keep this window open. Press Ctrl+C to stop.')
  if (process.platform === 'win32') {
    execFile(process.env.SystemRoot + '\\System32\\rundll32.exe', ['url.dll,FileProtocolHandler', url], error => {
      if (error) console.log('Open the address above in your browser.')
    })
  }
})
