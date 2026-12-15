import { test, expect } from '@playwright/test'

test('Escape keeps a busy Money dialog open and closes it when idle', async ({ page }) => {
  await page.goto('./#/money')
  const openIncome = () => page.getByRole('button', { name: '+ Income', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Income details' })
  const save = dialog.getByRole('button', { name: 'Save', exact: true })
  async function fill(title: string) {
    await openIncome()
    await dialog.getByLabel('Title', { exact: true }).fill(title)
    await dialog.getByLabel('Amount', { exact: true }).fill('1.00')
  }
  await fill('Test setup')
  await save.click()
  await expect(dialog).toHaveCount(0)

  // Hold a real IndexedDB write lock so the next save stays busy.
  await page.evaluate(() => new Promise<void>((resolve, reject) => {
    const open = indexedDB.open('LifeOS')
    open.onerror = () => reject(open.error)
    open.onupgradeneeded = () => {
      open.transaction?.abort()
      reject(Error('Test database not initialized'))
    }
    open.onsuccess = () => {
      const db = open.result
      const tx = db.transaction('settings', 'readwrite')
      const store = tx.objectStore('settings')
      let released = false
      const deadline = Date.now() + 15000
      const stopped = new Promise<void>(done => {
        tx.oncomplete = () => { db.close(); done() }
        tx.onabort = () => { db.close(); reject(tx.error); done() }
      })
      const win = window as Window & { releaseSettingsLock?: () => Promise<void> }
      win.releaseSettingsLock = () => { released = true; return stopped }
      function keepAlive() {
        const request = store.get('local')
        request.onsuccess = () => {
          if (!released && Date.now() < deadline) keepAlive()
          resolve()
        }
      }
      keepAlive()
    }
  }))

  try {
    await fill('Protected save')
    await save.click()
    await expect(save).toBeDisabled()
    await page.keyboard.press('Escape')
    await expect(dialog).toBeVisible()
  } finally {
    await page.evaluate(async () => {
      const win = window as Window & { releaseSettingsLock?: () => Promise<void> }
      await win.releaseSettingsLock?.()
      delete win.releaseSettingsLock
    })
  }
  await expect(dialog).toHaveCount(0)
  await expect(page.locator('.money-row').getByText('Protected save', { exact: true })).toBeVisible()
  await openIncome()
  await expect(dialog).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
})
