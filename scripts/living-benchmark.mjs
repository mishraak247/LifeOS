/* global document, requestAnimationFrame */
import { chromium, expect } from '@playwright/test'
import { randomUUID as uuid } from 'node:crypto'
import { performance } from 'node:perf_hooks'
import process from 'node:process'
import { Buffer } from 'node:buffer'
import { existsSync } from 'node:fs'
import console from 'node:console'
const url = process.argv[2] || 'http://127.0.0.1:3000/'
const browser = await chromium.launch(
  existsSync('/usr/bin/chromium') ? { executablePath: '/usr/bin/chromium' } : {},
)
try {
  const p = await browser.newPage()
  p.setDefaultTimeout(60000)
  const button = (name) => p.getByRole('button', { name, exact: true })
  async function time(label, action) {
    const start = performance.now()
    await action()
    await p.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true)))),
    )
    console.log(label, Math.round(performance.now() - start), 'ms')
  }
  await p.goto(url + '#/settings')
  const data = await p.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 1024
    canvas.height = 768
    const ctx = canvas.getContext('2d')
    let seed = 67
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    for (let i = 0; i < 3500; i++) {
      ctx.fillStyle = 'hsl(' + Math.floor(rand() * 360) + ' 45% 65%)'
      ctx.fillRect(rand() * 1024, rand() * 768, rand() * 100, rand() * 100)
    }
    return canvas.toDataURL('image/jpeg', 0.84)
  })
  const series = (n, fn) => Array.from({ length: n }, (_, i) => fn(i))
  const assets = series(64, () => ({ id: uuid(), data }))
  console.log(
    'JPEG storage',
    Math.round((((data.length - 23) * 0.75 * assets.length) / 1048576) * 100) / 100,
    'MiB',
  )
  const products = assets.map((a, i) => ({
    id: uuid(),
    title: 'Product ' + i,
    category: 'Home',
    notes: '',
    photo: a.id,
    buy: false,
    quantity: 2,
  }))
  const lists = [{ id: uuid(), title: 'Market', date: '2026-12-14', notes: '', archived: false }]
  const items = series(3000, (i) => ({
    id: uuid(),
    listId: lists[0].id,
    title: 'Item ' + i,
    quantity: 1,
    unit: 'kg',
    notes: '',
    price: '',
    category: 'Produce',
    sources: [],
    stocked: false,
    bought: false,
  }))
  const notes = series(1000, (i) => ({
    id: uuid(),
    title: 'Note ' + i,
    updated: new Date(1700000000000 + i * 5000).toISOString(),
    favorite: false,
    pinned: false,
    trash: false,
    tags: 'journal',
    doc: {
      type: 'doc',
      content: [
        { type: 'paragraph', content: [{ type: 'text', text: 'Morning reflections. '.repeat(45) + i }] },
      ],
    },
  }))
  const settings = {
    name: '',
    theme: 'Light',
    accent: 'Sage',
    weekStart: 'Monday',
    clock: 'Automatic',
    format: 'Local',
    start: 'Home',
    reduced: true,
    hidden: [],
    collapsed: [],
  }
  const buffer = Buffer.from(
    JSON.stringify({
      version: 3,
      planner: {
        lists,
        items,
        assets,
        products,
        notes,
        settings,
        folders: [],
        meals: [],
        recipes: [],
        tasks: [],
        projects: [],
        events: [],
        habits: [],
        checks: [],
        logs: [],
      },
    }),
  )
  await time('Read and validate file', async () => {
    await p
      .locator('input[type=file]')
      .setInputFiles({ name: 'data.json', mimeType: 'application/json', buffer })
    await p.getByRole('checkbox', { name: /I saved/ }).check()
  })
  await time('Replace through commit', async () => {
    await button('Replace data').click()
    await p.getByText('Backup restored.').waitFor()
  })
  await time('Reload notebook', async () => {
    await p.goto(url + '#/notebook')
    await p.reload()
    await p.locator('.ProseMirror').waitFor()
  })
  await time('Search 1000 notes', async () => {
    await p.getByLabel('Search notebook').fill('Note 789')
    await expect(p.locator('.index-row')).toHaveCount(1)
  })
  await time('Note edit including debounce', async () => {
    await p.locator('.ProseMirror').fill('Revised')
    await p.getByText('Saving…').waitFor()
    await p.getByText('Saved', { exact: true }).waitFor()
  })
  await time('Open shopping list', async () => {
    await p.goto(url + '#/groceries')
    await expect(p.locator('.shop-name')).toHaveCount(100)
  })
  await time('Filter 3000 items', async () => {
    await p.getByLabel('Search items').fill('Item 2999')
    await expect(p.locator('.shop-name')).toHaveCount(1)
  })
  await time('Show and decode 64 photos', async () => {
    await p.goto(url + '#/products')
    await expect(p.locator('.local-photo')).toHaveCount(64)
    await p.locator('.local-photo').evaluateAll((images) => Promise.all(images.map((i) => i.decode())))
  })
} finally {
  await browser.close()
}
