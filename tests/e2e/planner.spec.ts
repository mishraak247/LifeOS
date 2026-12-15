import { expect, test, chromium, type Page, type TestInfo } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { readFile } from 'node:fs/promises'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const box = (page: Page, name: string) => page.getByRole('checkbox', { name, exact: true })
async function save(page: Page) {
  await button(page, 'Save task').click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
}
async function add(page: Page, title: string, fields?: () => Promise<void>) {
  await button(page, 'Add task').click()
  await page.getByLabel('Task title').fill(title)
  await fields?.()
  await save(page)
}
async function nav(page: Page, name: string) {
  const menu = button(page, 'Open navigation')
  if (await menu.isVisible()) await menu.click()
  await page.getByRole('link', { name, exact: true }).click()
}
async function inspect(page: Page, info: TestInfo, file: string) {
  await page.evaluate(() => document.fonts.ready)
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBe(0)
  await page.screenshot({ path: info.outputPath(file + '.png'), fullPage: true, animations: 'disabled' })
  const result = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze()
  expect(result.violations.map((v) => [v.id, v.nodes.map((n) => n.failureSummary)])).toEqual([])
}
test.beforeEach(async ({ page }) => {
  test.setTimeout(75000)
  await page.clock.setFixedTime(new Date('2026-12-14T14:15:00Z'))
  await page.goto('./')
  await expect(button(page, 'Add task')).toBeVisible()
})
test('daily plan, recurrence, subtask, sample isolation and offline edit', async ({
  page,
  context,
}, info) => {
  const problems: string[] = []
  page.on('pageerror', (e) => problems.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') problems.push(m.text())
  })
  page.on('request', (r) => {
    if (!r.url().startsWith('data:') && !r.url().startsWith('http://127.0.0.1:4173/')) problems.push(r.url())
  })
  await page.keyboard.press('Alt+n')
  await page.getByLabel('Task title').fill('Portfolio review')
  await page.getByLabel('Time (optional)').fill('10:30')
  await page.getByLabel('Category').fill('Work')
  await page.getByLabel('Repeat').selectOption('weekdays')
  await page.getByRole('dialog').getByLabel('Priority').selectOption('High')
  await page.getByLabel('Tags').fill('studio, weekly')
  await page.getByText('More details').click()
  await page.getByLabel('Description').fill('Discuss the new collection')
  await page.getByLabel('Notes').fill('Bring sketches')
  await inspect(page, info, 'editor')
  await save(page)
  await add(page, 'Return library books', async () => {
    await button(page, 'Add subtask').click()
    await page.getByLabel('Subtask 1', { exact: true }).fill('Pack tote bag')
  })
  await add(page, 'Evening walk', async () => {
    await page.getByLabel('Category').fill('Care')
    await page.getByLabel('Time (optional)').fill('18:00')
  })
  await add(page, 'Call the florist', async () => {
    await page.getByLabel('Due date').fill('2026-12-15')
  })
  await box(page, 'Pack tote bag').check()
  await box(page, 'Portfolio review').first().check()
  await expect(page.getByText('33%')).toBeVisible()
  await inspect(page, info, 'dashboard')
  await page.reload()
  await expect(box(page, 'Pack tote bag')).toBeChecked()
  await expect(page.getByText('1 of 3 complete')).toBeVisible()
  await page.getByRole('link', { name: 'Help, privacy & terms', exact: true }).click()
  await button(page, 'Try an example week').click()
  await expect(page.getByText('Portfolio review')).toHaveCount(0)
  await button(page, 'Exit sample').click()
  await button(page, 'Tue 15').click()
  await expect(page.getByText('0 of 2 complete')).toBeVisible()
  await context.setOffline(true)
  await page
    .getByRole('button', { name: /Edit Portfolio review/ })
    .first()
    .click()
  await expect(page.getByLabel('Notes')).toHaveValue('Bring sketches')
  await page.getByLabel('Task title').fill('Studio review')
  await save(page)
  await button(page, 'Today').click()
  await expect(box(page, 'Portfolio review').first()).toBeChecked()
  await box(page, 'Portfolio review').first().uncheck()
  await expect(page.getByText('0 of 3 complete')).toBeVisible()
  await add(page, 'Offline addition')
  await context.setOffline(false)
  await page.reload()
  await expect(box(page, 'Offline addition')).toBeVisible()
  expect(problems).toEqual([])
})
test('task views, filters, ordering, deletion, undo and keyboard search', async ({ page }, info) => {
  await nav(page, 'Tasks')
  await add(page, 'Send invitations', async () => {
    await page.getByLabel('Due date').fill('2026-12-13')
  })
  await add(page, 'Pick up flowers', async () => {
    await page.getByLabel('Tags').fill('garden')
    await page.getByRole('dialog').getByLabel('Priority').selectOption('High')
  })
  await add(page, 'Book train tickets', async () => {
    await page.getByLabel('Due date').fill('2026-12-31')
  })
  await button(page, 'Move Pick up flowers up').press('Enter')
  await expect(page.locator('.item-title').first()).toContainText('Pick up flowers')
  await inspect(page, info, 'tasks')
  if (info.project.name === 'desktop') {
    await page.locator('.grip').nth(2).dragTo(page.locator('.item-title').first())
    await expect(page.locator('.item-title').first()).toContainText('Book train tickets')
  }
  await page.reload()
  await expect(page.locator('.item-title').first()).toContainText(
    info.project.name === 'desktop' ? 'Book train tickets' : 'Pick up flowers',
  )
  await page.keyboard.press('/')
  const search = page.getByLabel('Search tasks')
  await expect(search).toBeFocused()
  await search.fill('#garden')
  await expect(page.locator('.item-title')).toHaveCount(1)
  await search.clear()
  await page.getByLabel('Sort by').selectOption('Due date')
  await expect(page.locator('.item-title').first()).toContainText('Send invitations')
  await page.getByLabel('Priority').selectOption('High')
  await expect(page.locator('.item-title')).toHaveCount(1)
  await page.getByLabel('Priority').selectOption('')
  for (const [name, title] of [
    ['Upcoming', 'Book train tickets'],
    ['Overdue', 'Send invitations'],
    ['Today', 'Pick up flowers'],
  ] as const) {
    await button(page, name).click()
    await expect(page.locator('.item-title')).toHaveCount(1)
    await expect(box(page, title)).toBeVisible()
  }
  await page.getByRole('button', { name: /Edit Pick up flowers/ }).click()
  await button(page, 'Delete').click()
  await button(page, 'Confirm deletion').click()
  await expect(box(page, 'Pick up flowers')).toHaveCount(0)
  await button(page, 'Undo').click()
  await expect(box(page, 'Pick up flowers')).toBeVisible()
})
test('preferences, JSON export, invalid input, reset and confirmed import', async ({ page }, info) => {
  await add(page, 'Bake bread')
  await page.getByRole('button', { name: /Schedule/ }).click()
  await nav(page, 'Settings')
  await page.getByLabel('Display name').fill('Sam')
  await page.getByLabel('Theme').selectOption('Dark')
  await page.getByLabel('First day of week').selectOption('Sunday')
  await page.getByLabel('Date format').selectOption('YYYY-MM-DD')
  await page.getByLabel('Accent color').selectOption('Peach')
  await page.getByLabel('Time format').selectOption('24 hour')
  await page.getByLabel('Start page').selectOption('Tasks')
  await box(page, 'Reduce motion').check()
  await box(page, 'Care').uncheck()
  await button(page, 'Save settings').click()
  await expect(page.getByText('Settings saved')).toBeVisible()
  await inspect(page, info, 'settings')
  await page.reload()
  await expect(page.getByLabel('Theme')).toHaveValue('Dark')
  const downloaded = page.waitForEvent('download')
  await button(page, 'Export JSON').click()
  const bytes = await readFile(await (await downloaded).path())
  const file = page.locator('input[type=file]')
  const upload = (buffer: Buffer) =>
    file.setInputFiles({ name: 'planner.json', mimeType: 'application/json', buffer })
  await upload(Buffer.from('{"version":1,"planner":null}'))
  await expect(page.getByRole('alert')).toContainText('Cannot import')
  await button(page, 'Dismiss').click()
  await upload(bytes)
  await button(page, 'Cancel').click()
  await expect(page.getByLabel('Display name')).toHaveValue('Sam')
  await button(page, 'Reset local data').click()
  await expect(button(page, 'Confirm reset')).toBeDisabled()
  await page.getByRole('checkbox', { name: /I saved my backup/ }).check()
  await button(page, 'Confirm reset').click()
  await expect(page.getByLabel('Display name')).toHaveValue('')
  await upload(bytes)
  await expect(button(page, 'Replace data')).toBeDisabled()
  await page.getByRole('checkbox', { name: /I saved my backup/ }).check()
  await button(page, 'Replace data').click()
  await expect(page.getByText(/Backup restored/)).toBeVisible()
  await page.goto('./')
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Tasks' })).toBeVisible()
  await nav(page, 'Today')
  await expect(page.getByText('Good morning, Sam')).toBeVisible()
  await expect(page.locator('.salutation time')).toHaveText('2026-12-14')
  await expect(page.locator('.day').first()).toContainText('Sun')
  await expect(page.getByRole('button', { name: /Schedule/ })).toHaveAttribute('aria-expanded', 'false')
  await expect(page.getByRole('region', { name: 'Care' })).toHaveCount(0)
  await expect(box(page, 'Bake bread')).toBeVisible()
  await inspect(page, info, 'dark')
})
test('stored data survives a Chromium process restart', async ({ baseURL }, info) => {
  const launch = () =>
    chromium.launchPersistentContext(info.outputPath('profile'), {
      ...info.project.use.launchOptions,
      headless: true,
    })
  const first = await launch()
  try {
    const page = await first.newPage()
    await page.goto(baseURL!)
    await add(page, 'Remember this')
  } finally {
    await first.close()
  }
  const second = await launch()
  try {
    const page = await second.newPage()
    await page.goto(baseURL!)
    await expect(box(page, 'Remember this')).toBeVisible()
  } finally {
    await second.close()
  }
})

test('blocked database startup offers recovery without clearing the planner', async ({ page }) => {
  await add(page, 'Keep my task')
  await page.addInitScript(() => {
    const key = 'fail-once'
    if (!sessionStorage.getItem(key)) {
      sessionStorage.setItem(key, 'yes')
      Object.defineProperty(indexedDB, 'databases', {
        value: async () => {
          throw Error('Storage unavailable')
        },
      })
    }
  })
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Planner unavailable' })).toBeVisible()
  await button(page, 'Try again').click()
  await expect(box(page, 'Keep my task')).toBeVisible()
})
