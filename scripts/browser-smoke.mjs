import { expect, firefox, webkit } from '@playwright/test'
import process from 'node:process'
import console from 'node:console'
const url = process.argv[2] || 'http://127.0.0.1:3000/'
for (const type of [webkit, firefox]) {
  let browser
  try {
    browser = await type.launch({ executablePath: type.executablePath(), timeout: 15000 })
    console.log(type.name(), browser.version())
    const p = await browser.newPage()
    p.setDefaultTimeout(10000)
    await p.goto(url + '#/calendar')
    await p.getByRole('button', { name: 'New event' }).click()
    await p.getByLabel('Event title').fill('Engine check')
    await p.getByRole('button', { name: 'Save event' }).click()
    await expect(p.getByRole('dialog')).toHaveCount(0)
    await expect(p.locator('.cell .chip')).toContainText('Engine check')
    await p.reload()
    await expect(p.locator('.cell .chip')).toContainText('Engine check')
    for (const view of ['work', 'care', 'products', 'tasks', 'groceries', 'meals', 'recipes', 'notebook']) {
      await p.goto(url + '#/' + view)
      await expect(p.locator('h1')).toBeVisible()
    }
    await p.getByRole('button', { name: 'New note' }).click()
    await p.locator('.ProseMirror').fill('Saved locally')
    await expect(p.getByText('Saved', { exact: true })).toBeVisible()
    await p.reload()
    await expect(p.locator('.ProseMirror')).toHaveText('Saved locally')
    console.log('PASS event and note create/reload and module navigation')
  } catch (e) {
    console.error(type.name(), e.message.slice(0, 850))
    process.exitCode = 1
  } finally {
    await browser?.close()
  }
}
