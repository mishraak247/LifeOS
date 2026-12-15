// Verify the production bytes and exercise the shipped loopback server.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { cp, mkdtemp, readFile, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { request } from 'node:http'
import { setTimeout as delay } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../dist/', import.meta.url))
const digest = bytes => createHash('sha256').update(bytes).digest('hex')
const read = name => readFile(join(root, name))
async function walk(dir, prefix = '') {
  const names = []
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = prefix + entry.name
    if (entry.isDirectory()) names.push(...await walk(join(dir, entry.name), path + '/'))
    else {
      assert(entry.isFile(), 'Unexpected production entry: ' + path)
      names.push(path)
    }
  }
  return names.sort()
}
const files = await walk(root)
const worker = await read('sw.js')
const match = /^const FILES = (\[.*\])$/m.exec(worker.toString())
assert(match, 'Missing generated offline manifest')
const entries = JSON.parse(match[1])
assert(Array.isArray(entries) && entries.length > 0)
assert.equal(new Set(entries.map(e => e.path)).size, entries.length)
assert.deepEqual(entries.map(e => e.path).sort(), files.filter(f => f !== 'sw.js' && f !== '_headers'))
for (const { path, sha256 } of entries) {
  assert.match(path, /^(?:[\w.-]+\/)*[\w.-]+$/)
  assert(!path.split('/').some(s => s === '.' || s === '..'))
  assert.match(sha256, /^[a-f0-9]{64}$/)
  assert.equal(digest(await read(path)), sha256, 'Offline digest mismatch: ' + path)
}
for (const required of ['index.html', 'manifest.webmanifest', 'LifeOS-LICENSE.txt', 'JS-LICENSES.md', 'DM-Sans-LICENSE.txt', '_headers']) {
  assert(files.includes(required), 'Missing release file: ' + required)
}
const manifest = JSON.parse(await read('manifest.webmanifest'))
assert.equal(manifest.start_url, './')
assert.equal(manifest.scope, './')
for (const size of ['192x192','512x512']) {
  const icon = manifest.icons.find(i => i.sizes === size)
  assert(icon && files.includes(icon.src), 'Missing manifest icon: ' + size)
  const png = await read(icon.src)
  assert.equal(png.subarray(0,8).toString('hex'), '89504e470d0a1a0a')
  assert.equal(png.readUInt32BE(16), Number(size.split('x')[0]))
  assert.equal(png.readUInt32BE(20), Number(size.split('x')[0]))
}
const headers = (await read('_headers')).toString()
for (const rule of ['X-Content-Type-Options: nosniff', 'Referrer-Policy: no-referrer', 'X-Frame-Options: DENY', "frame-ancestors 'none'"]) {
  assert(headers.includes(rule), 'Missing host security rule: ' + rule)
}
assert.match(headers, /\/sw\.js\r?\n\s+Cache-Control: no-cache/)
console.log('PASS production file inventory, offline SHA-256 digests, icons and host header configuration')

const dir = await mkdtemp(join(tmpdir(), 'lifeos-release-'))
let child
let output = ''
const url = 'http://127.0.0.1:4173/'
function probe(path, method, host = '127.0.0.1:4173') {
  return new Promise((resolve, reject) => {
    const req = request({ hostname:'127.0.0.1', port:4173, path, method, headers:{Host:host}, timeout:5000 }, res => {
      res.resume()
      res.on('end', () => resolve(res.statusCode))
    })
    req.on('error', reject)
    req.on('timeout', () => req.destroy(Error('Server request timeout')))
    req.end()
  })
}
try {
  await cp(root, join(dir, 'site'), { recursive:true })
  await cp(new URL('./server.mjs', import.meta.url), join(dir,'server.mjs'))
  // Use the runner's Node runtime; this does not test the native Windows launcher.
  child = spawn(process.execPath, [join(dir,'server.mjs')], { stdio:['ignore','pipe','pipe'], env:{...process.env} })
  child.stdout.on('data', chunk => { output += chunk })
  child.stderr.on('data', chunk => { output += chunk })
  for (let i=0; i<100 && !output.includes('LifeOS is running at'); i++) {
    if (child.exitCode !== null) throw Error(output || 'Server stopped')
    await delay(100)
  }
  assert(output.includes('LifeOS is running at'), output || 'Server startup timed out')
  for (const path of ['sw.js', ...entries.map(e => e.path)]) {
    const response = await fetch(url + path, { signal:AbortSignal.timeout(5000) })
    assert.equal(response.status, 200, path)
    assert.equal(response.headers.get('x-content-type-options'), 'nosniff')
    assert.equal(digest(Buffer.from(await response.arrayBuffer())), digest(await read(path)), path)
  }
  const response = await fetch(url + '?smoke=1', {signal:AbortSignal.timeout(5000)})
  assert.equal(response.status, 200)
  assert.equal(digest(Buffer.from(await response.arrayBuffer())), digest(await read('index.html')))
  assert.equal(await probe('/', 'HEAD'), 200)
  assert.equal(await probe('/', 'POST'), 403)
  assert.equal(await probe('/', 'GET', 'foreign.example'), 403)
  assert.equal(await probe('/%2e%2e/server.mjs', 'GET'), 404)
  assert.equal(await probe('/missing.js', 'GET'), 404)
  console.log('PASS packaged loopback server: exact bytes, root, HEAD, host/method isolation and rejected paths')
} finally {
  if (child && child.exitCode === null && child.signalCode === null) {
    const exited = once(child,'exit')
    child.kill()
    await exited
  }
  await rm(dir,{recursive:true,force:true})
}
