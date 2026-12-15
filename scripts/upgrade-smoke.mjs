// Pass the extracted M2 dist directory as the only argument. Use a fresh, disposable Chromium profile.
import { chromium, expect } from '@playwright/test'
import { createServer } from 'node:http'
import { mkdtemp, readFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import process from 'node:process'
import console from 'node:console'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
const profile = await mkdtemp(join(tmpdir(), 'lifeos-upgrade-'))
let root = process.argv[2]
if (!root) throw Error('Provide the M2 dist directory.')
const server = createServer(async (req, res) => {
  const path = req.url === '/' ? 'index.html' : req.url.slice(1)
  if (!/^(index\.html|assets\/[\w.-]+)$/.test(path)) {
    res.writeHead(404).end()
    return
  }
  const type = path.endsWith('.js')
    ? 'application/javascript'
    : path.endsWith('.css')
      ? 'text/css'
      : path.endsWith('.woff2')
        ? 'font/woff2'
        : 'text/html'
  try {
    const data = await readFile(join(root, path))
    res.writeHead(200, { 'content-type': type, 'cache-control': 'no-store' }).end(data)
  } catch {
    res.writeHead(404).end()
  }
})
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
const url = 'http://127.0.0.1:' + server.address().port + '/'
async function run(action) {
  const context = await chromium.launchPersistentContext(
    profile,
    existsSync('/usr/bin/chromium') ? { executablePath: '/usr/bin/chromium' } : {},
  )
  try {
    const p = await context.newPage()
    p.setDefaultTimeout(15000)
    await p.goto(url + '#/products')
    await action(p, (name) => p.getByRole('button', { name, exact: true }))
  } finally {
    await context.close()
  }
}
try {
  let backup
  await run(async (p, b) => {
    await b('Add product').click()
    await p.getByLabel('Product name').fill('Old photo')
    await p.getByLabel('Photo').setInputFiles('tests/fixtures/garden.png')
    await b('Save product').click()
    await expect(p.getByRole('dialog')).toHaveCount(0)
    await p.goto(url + '#/settings')
    const download = p.waitForEvent('download')
    await b('Export JSON').click()
    backup = await readFile(await (await download).path())
    expect(JSON.parse(backup).version).toBe(2)
    console.log('M2 wrote local product JPEG and exported v2')
  })
  root = 'dist'
  await run(async (p, b) => {
    await expect(p.locator('img.local-photo')).toBeVisible()
    await p.locator('img.local-photo').evaluate((i) => i.decode())
    console.log('M3 opened M2 storage and decoded the migrated photo')
    await p.goto(url + '#/settings')
    await p
      .locator('input[type=file]')
      .setInputFiles({ name: 'm2.json', mimeType: 'application/json', buffer: backup })
    await p.getByRole('checkbox', { name: /I saved/ }).check()
    await b('Replace data').click()
    await p.getByText('Backup restored.').waitFor()
    await p.goto(url + '#/notebook')
    await b('New note').click()
    await p.locator('.ProseMirror').fill('Still here')
    await p.getByText('Saving…').waitFor()
    await p.getByText('Saved', { exact: true }).waitFor()
  })
  await run(async (p) => {
    await expect(p.getByText('Old photo', { exact: true })).toBeVisible()
    await p.locator('img.local-photo').evaluate((i) => i.decode())
    await p.goto(url + '#/notebook')
    await expect(p.locator('.ProseMirror')).toHaveText('Still here')
    console.log('PASS actual v2 import, JPEG and new note after Chromium restart')
  })
} finally {
  server.close()
}
