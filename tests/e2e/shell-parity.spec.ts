import { expect, test } from '@playwright/test'
import { readFile } from 'node:fs/promises'

test('Today, grouped local search and device-only feedback work through the shell', async ({ page, isMobile }) => {
  await page.goto('./')
  await expect(page.getByRole('region', { name: 'Choose a day' }).locator('.day')).toHaveCount(7)
  await page.getByRole('button', { name: 'Add task', exact: true }).click()
  const editor = page.getByRole('dialog')
  await editor.getByLabel('Task title', { exact: true }).fill('Map a shell route')
  await editor.getByRole('button', { name: 'Save task', exact: true }).click()
  await expect(page.locator('.day[aria-current="date"] .day-ring')).toBeVisible()

  const utility = async (name: string) => {
    if (isMobile) await page.getByRole('button', { name: 'Open navigation' }).click()
    const scope = isMobile ? page.getByRole('dialog', { name: 'Navigation' }) : page.getByRole('banner')
    await scope.getByRole('button', { name, exact: true }).click()
  }
  await utility('Search')
  const search = page.getByRole('dialog', { name: 'Search' })
  const input = search.getByRole('searchbox', { name: 'Search LifeOS' })
  await input.fill('shell route')
  await input.press('ArrowDown')
  const result = search.getByRole('link', { name: /Map a shell route/ })
  await expect(result).toBeFocused()
  await expect(result.locator('time')).toBeVisible()
  await result.press('Enter')
  await expect(page.getByRole('heading', { level: 1, name: 'Tasks', exact: true })).toBeVisible()

  await utility('Feedback')
  const feedback = page.getByRole('dialog', { name: 'LifeOS feedback' })
  await feedback.getByLabel('Category').selectOption('Idea')
  await feedback.getByLabel('Description').fill('A private test report')
  const sampleImage = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 20
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, 20, 20)
    return canvas.toDataURL('image/png').split(',')[1]!
  })
  await feedback.getByLabel('Optional screenshot').setInputFiles({
    name: 'synthetic.png',
    mimeType: 'image/png',
    buffer: Buffer.from(sampleImage, 'base64'),
  })
  await feedback.getByRole('checkbox', { name: /Cover private information/ }).check()
  await feedback.getByRole('button', { name: 'Preview report' }).click()
  await expect(feedback.getByText('A private test report', { exact: false })).toBeVisible()
  const download = page.waitForEvent('download')
  await feedback.getByRole('button', { name: 'Download local report' }).click()
  const file = await download
  expect(file.suggestedFilename()).toBe('LifeOS-feedback.json')
  const report = JSON.parse(await readFile(await file.path(), 'utf8')) as { screenshot: string }
  expect(report).toEqual({
    format: 'lifeos-feedback.v1',
    category: 'Idea',
    description: 'A private test report',
    screenshot: expect.stringMatching(/^data:image\/png;base64,/),
  })
  expect(await page.evaluate(async (src) => {
    const image = new Image()
    image.src = src
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 20
    const ctx = canvas.getContext('2d')!
    ctx.drawImage(image, 0, 0)
    return [Array.from(ctx.getImageData(2, 2, 1, 1).data), Array.from(ctx.getImageData(2, 10, 1, 1).data)]
  }, report.screenshot)).toEqual([[0, 0, 0, 255], [255, 255, 255, 255]])
  await expect(feedback.getByRole('status')).toContainText('not sent')
})

test('notification reading does not complete or delete a reminder', async ({ page, isMobile }) => {
  await page.goto('./#/reminders?date=2026-01-01')
  await page.getByRole('button', { name: 'New reminder' }).click()
  const editor = page.getByRole('dialog')
  await editor.getByLabel('Title').fill('Keep this reminder open')
  await editor.getByLabel('Time').fill('08:00')
  await editor.getByRole('button', { name: 'Save reminder' }).click()
  await expect(editor).toHaveCount(0)

  const open = async (unread: number) => {
    if (isMobile) await page.getByRole('button', { name: 'Open navigation' }).click()
    const scope = isMobile ? page.getByRole('dialog', { name: 'Navigation' }) : page.getByRole('banner')
    await scope.getByRole('button', { name: unread ? 'Notifications, ' + unread + ' unread' : 'Notifications', exact: true }).click()
    return page.getByRole('dialog', { name: 'Notifications' })
  }
  const notifications = await open(1)
  await expect(notifications.getByRole('status')).toHaveText('1 unread')
  await notifications.getByRole('button', { name: 'Mark all read' }).click()
  await expect(notifications.getByRole('status')).toHaveText('0 unread')
  await page.reload()
  await open(0)
  await expect(notifications.getByRole('status')).toHaveText('0 unread')
  await notifications.getByRole('button', { name: 'Clear visible' }).click()
  await expect(notifications.getByText('No notifications.', { exact: false })).toBeVisible()
  await notifications.getByRole('button', { name: 'Close' }).click()
  await expect(page.getByRole('heading', { name: 'Keep this reminder open' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Complete', exact: true })).toBeVisible()
})

test('Notes group retains the selected date across planner navigation', async ({ page, isMobile }) => {
  await page.goto('./#/calendar?date=2026-12-11')
  if (isMobile) await page.getByRole('button', { name: 'Open navigation' }).click()
  await page.getByRole('navigation', { name: 'Planner' }).getByRole('link', { name: 'Notes', exact: true }).click()
  await expect(page).toHaveURL(/#\/notebook\?date=2026-12-11$/)
  await expect(page.getByRole('heading', { name: 'Notebook', exact: true })).toBeVisible()
})
