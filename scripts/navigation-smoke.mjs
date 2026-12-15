import { chromium, expect } from '@playwright/test'
import { existsSync } from 'node:fs'
import process from 'node:process'
import console from 'node:console'
const root = process.argv[2] || 'http://127.0.0.1:3000/'
const browser = await chromium.launch(
  existsSync('/usr/bin/chromium') ? { executablePath: '/usr/bin/chromium' } : {},
)
try {
  const page = await browser.newPage({
    isMobile: true,
    hasTouch: true,
    viewport: { width: 390, height: 844 },
  })
  const errors = []
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(root + '#/notebook')
  await page.getByRole('button', { name: 'New note' }).click()
  await page.locator('.ProseMirror').waitFor()
  await page.getByLabel('Notebook image').setInputFiles('tests/fixtures/garden.png')
  const img = page.locator('.ProseMirror img')
  await img.waitFor()
  await expect(page.getByText('Saved', { exact: true })).toBeVisible()
  for (let i = 0; i < 30; i++) {
    await page.goto(root + '#/settings')
    await page.getByLabel('Theme').waitFor()
    await page.goto(root + '#/notebook')
    await img.waitFor({ state: 'attached' })
  }
  await img.evaluate((i) => i.decode())
  await page.reload()
  await img.evaluate((i) => i.decode())
  expect(errors).toEqual([])
  console.log(
    'PASS mobile notebook and settings switched 30 times, image decoded after reload, zero console or page errors',
  )
} finally {
  await browser.close()
}
