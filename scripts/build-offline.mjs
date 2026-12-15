import { createHash } from 'node:crypto'
import { readdir, readFile, writeFile } from 'node:fs/promises'
import { resolve, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../dist/', import.meta.url))
const digest = data => createHash('sha256').update(data).digest('hex')
async function walk(dir) {
  const result = []
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = resolve(dir, entry.name)
    if (entry.isDirectory()) result.push(...await walk(path))
    else if (entry.isFile()) result.push(path)
  }
  return result
}
const files = []
let bytes = 0
for (const path of (await walk(root)).sort()) {
  const name = relative(root, path).replaceAll('\\', '/')
  if (!/^(LifeOS-LICENSE\.txt|DM-Sans-LICENSE\.txt|JS-LICENSES\.md|index\.html|manifest\.webmanifest|icons\/[\w.-]+\.png|assets\/[\w./-]+\.(?:js|css|woff2?|svg|png|webp|jpe?g|avif))$/.test(name)) continue
  const data = await readFile(path)
  bytes += data.length
  files.push({ path: name, sha256: digest(data) })
}
if (!files.some(f => f.path === 'index.html') || !files.some(f => f.path.endsWith('.js')) || !files.some(f => f.path === 'manifest.webmanifest')) throw Error('Incomplete production build')
const template = await readFile(new URL('./sw-template.txt', import.meta.url), 'utf8')
const version = digest(JSON.stringify(files) + template).slice(0, 24)
await writeFile(resolve(root, 'sw.js'), template.replace('__RELEASE__', JSON.stringify(version)).replace('__FILES__', JSON.stringify(files)))
console.log(`Offline release ${version}: ${files.length} files, ${bytes} bytes`)
