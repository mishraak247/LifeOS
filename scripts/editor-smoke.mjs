import { chromium, expect } from '@playwright/test'
import { existsSync } from 'node:fs'
import process from 'node:process'
import console from 'node:console'
const root = process.argv[2] || 'http://127.0.0.1:3000/'
const browser = await chromium.launch(
  existsSync('/usr/bin/chromium') ? { executablePath: '/usr/bin/chromium' } : {},
)
try {
  const p = await browser.newPage()
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  const button = (name) => p.getByRole('button', { name, exact: true })
  await p.goto(root + '#/notebook')
  const templates = p.getByLabel('Note template')
  const body = p.locator('.ProseMirror')
  const titles = await templates.locator('option').allTextContents()
  expect(titles).toHaveLength(9)
  for (const name of titles.slice(1)) {
    await templates.selectOption(name)
    await button('New note').click()
    await expect(p.getByLabel('Note title')).toHaveValue(name)
    await expect(body.locator('h2').first()).toBeVisible()
  }
  console.log('PASS eight templates materialized as editable notes')
  await templates.selectOption('Blank note')
  await button('New note').click()
  await expect(p.getByLabel('Note title')).toHaveValue('')
  await body.click()
  await p.keyboard.type('A field guide')
  await p.keyboard.press('Control+a')
  for (const name of ['Italic', 'Underline', 'Strike']) await button(name).click()
  p.once('dialog', (d) => d.accept('https://example.org/guide'))
  await button('Link').click()
  await expect(body.locator('a')).toHaveAttribute('href', 'https://example.org/guide')
  await button('Undo').click()
  await expect(body.locator('a')).toHaveCount(0)
  await button('Redo').click()
  await expect(body.locator('a')).toHaveCount(1)
  await expect(p.getByText('Saved', { exact: true })).toBeVisible()
  await p.reload()
  await expect(body.locator('a')).toHaveAttribute('href', 'https://example.org/guide')
  for (const tag of ['em', 'u', 's']) await expect(body.locator(tag)).toHaveText('A field guide')
  await button('Duplicate note').click()
  await expect(p.locator('.index-row')).toHaveCount(10)
  await expect(body.locator('a')).toHaveText('A field guide')
  expect(errors).toEqual([])
  console.log('PASS italic, underline, strike, link, undo, redo, reload and duplication')
} finally {
  await browser.close()
}
