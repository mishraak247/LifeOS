import { expect, test, type Page } from '@playwright/test'

const opener = (page: Page) => page.getByRole('button', { name: 'Ask LifeOS', exact: true })
const assistant = (page: Page) => page.getByRole('dialog', { name: 'LifeOS Assistant', exact: true })

test('floating assistant is reachable across planner screens and yields to the full page', async ({ page }) => {
  await page.goto('./')
  await expect(page.getByRole('link', { name: 'Plan with LifeOS Assistant', exact: true })).toHaveCount(0)
  await expect(opener(page)).toBeVisible()
  await expect(opener(page)).toHaveAttribute('aria-keyshortcuts', 'Alt+Shift+A')
  await opener(page).click()
  await expect(assistant(page)).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(assistant(page)).not.toBeVisible()
  await expect(opener(page)).toBeFocused()

  await page.goto('./#/tasks')
  await expect(opener(page)).toBeVisible()
  await page.goto('./#/calendar')
  await expect(opener(page)).toBeVisible()
  await page.keyboard.press('Alt+Shift+A')
  const panel = assistant(page)
  await expect(panel).toBeVisible()

  const bounds = await panel.boundingBox()
  const viewport = page.viewportSize()
  expect(bounds).not.toBeNull()
  expect(viewport).not.toBeNull()
  if (!bounds || !viewport) throw new Error('Expected an on-screen assistant dialog')
  expect(bounds.width).toBeGreaterThan(240)
  expect(bounds.height).toBeGreaterThan(180)
  expect(bounds.x).toBeGreaterThanOrEqual(-1)
  expect(bounds.y).toBeGreaterThanOrEqual(-1)
  expect(bounds.x + bounds.width).toBeLessThanOrEqual(viewport.width + 1)
  expect(bounds.y + bounds.height).toBeLessThanOrEqual(viewport.height + 1)

  await panel.getByRole('link', { name: 'Open full assistant', exact: true }).click()
  await expect(page).toHaveURL(/#\/assistant(?:\?|$)/)
  await expect(page.getByRole('heading', { name: 'LifeOS Assistant', exact: true, level: 1 })).toBeVisible()
  await expect(opener(page)).not.toBeVisible()
  await expect(panel).not.toBeVisible()
})

test('assistant drafts stay local and do not write until explicitly confirmed', async ({ page, baseURL }) => {
  if (!baseURL) throw new Error('Expected preview server base URL')
  const origin = new URL(baseURL).origin
  const outside: string[] = []
  await page.route('**/*', async route => {
    const url = new URL(route.request().url())
    if ((url.protocol === 'http:' || url.protocol === 'https:') && url.origin !== origin) {
      outside.push(url.href)
      await route.abort()
    } else {
      await route.continue()
    }
  })

  const date = '2026-12-14'
  const title = 'Confirm the local floating draft'
  const task = page.getByRole('checkbox', { name: title, exact: true })
  const panel = assistant(page)
  await page.clock.setFixedTime(new Date('2026-12-14T14:15:00Z'))
  await page.goto('./#/tasks?date=' + date)
  await expect(task).toHaveCount(0)

  async function previewDraft() {
    await opener(page).click()
    await panel.getByRole('button', { name: 'Draft tasks', exact: true }).click()
    await panel.getByRole('textbox', { name: 'Task titles', exact: true }).fill(title)
    await panel.getByRole('button', { name: 'Review draft', exact: true }).click()
    await expect(panel.getByRole('listitem').filter({ hasText: title })).toBeVisible()
  }
  await previewDraft()
  await page.reload()
  await expect(task).toHaveCount(0)

  await previewDraft()
  await panel.getByRole('button', { name: 'Confirm and add tasks', exact: true }).click()
  await expect(panel.getByText('1 tasks added to ' + date + '.', { exact: true })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(panel).not.toBeVisible()
  await expect(task).toBeVisible()
  const undo = page.getByRole('button', { name: 'Undo', exact: true })
  await expect(undo).toBeVisible()
  const [undoBox, dockBox] = await Promise.all([undo.boundingBox(), opener(page).boundingBox()])
  expect(undoBox && dockBox && undoBox.y + undoBox.height <= dockBox.y).toBe(true)
  await page.reload()
  await expect(task).toHaveCount(1)
  expect(outside).toEqual([])
})
