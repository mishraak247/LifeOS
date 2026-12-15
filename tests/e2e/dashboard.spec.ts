import { expect, test as base, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

const test = base.extend<{ diagnostics: void }>({
  diagnostics: [async ({ page, baseURL }, use) => {
    const errors: string[] = []
    page.on('console', message => {
      if (message.type() === 'error') errors.push(message.text())
    })
    page.on('pageerror', error => errors.push(error.message))
    page.on('request', request => {
      if (request.url().startsWith('data:')) return
      if (new URL(request.url()).origin !== new URL(baseURL!).origin) errors.push('External request ' + request.url())
    })
    await use()
    expect(errors, 'Console errors, uncaught exceptions or external requests').toEqual([])
  }, { auto: true }],
})

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-14T14:15:00Z'))
  await page.goto('./')
  await expect(page.getByRole('heading', { name: 'Good morning' })).toBeVisible()
})

async function checkLayout(page: Page) {
  const measurements = await page.evaluate(async () => {
    await document.fonts.ready
    return {
      overflow: document.documentElement.scrollWidth - window.innerWidth,
      images: Array.from(document.images).filter(image => !image.naturalWidth).map(image => image.src),
      fonts: document.fonts.check('16px "DM Sans"'),
    }
  })
  expect(measurements).toEqual({ overflow: 0, images: [], fonts: true })
}

async function scan(page: Page) {
  const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()
  expect(result.violations.map(v => ({
    issue: v.id, nodes: v.nodes.map(node => [node.target, node.failureSummary]),
  }))).toEqual([])
}

test('empty dashboard, responsive columns, card disclosure and reduced motion', async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await checkLayout(page)
  const days = page.getByRole('region', { name: 'Choose a day' })
  await expect(days.locator('[aria-pressed]')).toHaveCount(7)
  const monday = days.getByRole('button', { name: 'Mon 14' })
  await expect(monday).toHaveAttribute('aria-current', 'date')
  await expect(monday).toHaveAccessibleDescription('Monday, December 14, 2026')
  await expect(page.getByText('No items yet')).toBeVisible()
  const columns = await page.locator('.cards').evaluate(el => getComputedStyle(el).gridTemplateColumns.split(' ').length)
  expect(columns).toBe({ desktop: 3, tablet: 2, mobile: 1 }[info.project.name])
  await page.screenshot({ path: info.outputPath('home.png') })
  await page.screenshot({ path: info.outputPath('home-full.png'), fullPage: true })
  await scan(page)
  const toggle = page.getByRole('button', { name: /Schedule/ })
  await expect(toggle).toHaveCSS('transition-duration', '0s')
  await toggle.click()
  await expect(page.getByText('No events scheduled')).toBeHidden()
  await toggle.click()
  await expect(page.getByText('No events scheduled')).toBeVisible()
})

test('date jump, leap day, week controls, back and today', async ({ page }) => {
  await page.getByRole('button', { name: 'December 2026' }).click()
  const picker = page.getByRole('dialog', { name: 'Go to date' })
  await expect(picker).toBeVisible()
  await scan(page)
  await picker.getByLabel('Choose a date').fill('2024-02-29')
  await picker.getByRole('button', { name: 'Go to date' }).click()
  await expect(page).toHaveURL(/#\/\?date=2024-02-29$/)
  const date = page.locator('.hero time')
  await expect(date).toHaveText('Thursday, February 29, 2024')
  await page.getByRole('button', { name: 'Next week' }).click()
  await expect(date).toHaveText('Thursday, March 7, 2024')
  await page.getByRole('button', { name: 'Previous week' }).click()
  await expect(date).toHaveText('Thursday, February 29, 2024')
  await page.getByRole('button', { name: 'Fri 1' }).click()
  await expect(date).toHaveText('Friday, March 1, 2024')
  await page.goBack()
  await expect(date).toHaveText('Thursday, February 29, 2024')
  await page.getByRole('button', { name: 'Today' }).click()
  await expect(date).toHaveText('Monday, December 14, 2026')
})

test('sample is opt-in, consistent across routes and cleared on exit or reload', async ({ page }, info) => {
  const preview = page.getByRole('button', { name: 'Try an example week', exact: true })
  const openPreview = async () => {
    await page.getByRole('link', { name: 'Help, privacy & terms', exact: true }).click()
    await preview.click()
  }
  await expect(page.locator('header.topbar').getByRole('button', { name: /sample|example/i })).toHaveCount(0)
  await openPreview()
  await expect(page.getByText('50%')).toBeVisible()
  await expect(page.getByText('3 of 6 complete')).toBeVisible()
  await expect(page.getByText('Pottery class')).toBeVisible()
  await checkLayout(page)
  await page.screenshot({ path: info.outputPath('sample.png'), fullPage: true })
  await scan(page)
  await page.getByRole('link', { name: /View all/ }).click()
  await expect(page).toHaveURL(/#\/upcoming$/)
  await expect(page.getByRole('listitem')).toHaveCount(7)
  await checkLayout(page)
  await page.screenshot({ path: info.outputPath('upcoming.png'), fullPage: true })
  await scan(page)
  await page.getByRole('link', { name: /Coffee with Maya/ }).click()
  await expect(page.getByText('0 of 2 complete')).toBeVisible()
  await expect(page.getByText('Water the plants')).toBeVisible()
  await page.getByRole('button', { name: 'Exit sample' }).click()
  await expect(page.getByText('No items yet')).toBeVisible()
  await openPreview()
  await page.reload()
  await expect(page.getByRole('button', { name: 'Exit sample' })).toHaveCount(0)
  await expect(page.getByText('No items yet')).toBeVisible()
  expect(await page.evaluate(async () => ({
    local: localStorage.length, session: sessionStorage.length, databases: await indexedDB.databases(),
    cookies: document.cookie, caches: await caches.keys(),
  }))).toEqual({ local: 0, session: 0, databases: [], cookies: '', caches: [] })
})

test('keyboard access, privacy, navigation and error recovery', async ({ page }, info) => {
  await page.keyboard.press('Tab')
  await expect(page.getByRole('link', { name: 'Skip to planner' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('main')).toBeFocused()
  const privacy = page.getByRole('button', { name: 'Local only' })
  await privacy.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog', { name: 'Local only' })).toBeVisible()
  await scan(page)
  await page.keyboard.press('Escape')
  await expect(privacy).toBeFocused()
  if (info.project.name === 'mobile') {
    await page.getByRole('button', { name: 'Open navigation' }).click()
    await expect(page.getByRole('dialog', { name: 'Navigation' })).toBeVisible()
    await scan(page)
  }
  await page.getByRole('link', { name: 'Upcoming', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Upcoming' })).toBeVisible()
  await page.goto('./#/missing')
  await expect(page.getByText('Page not found')).toBeVisible()
  await page.goto('./#/?date=2026-02-29')
  await expect(page.getByText('Date unavailable')).toBeVisible()
  await page.getByRole('link', { name: 'Return to today' }).click()
  await expect(page.getByText('Good morning')).toBeVisible()
})

test('loaded shell works without connectivity across daylight saving changes', async ({ page, context }) => {
  await page.waitForLoadState('networkidle')
  await context.setOffline(true)
  await page.getByRole('button', { name: 'December 2026' }).click()
  await page.getByLabel('Choose a date').fill('2026-03-07')
  await page.getByRole('button', { name: 'Go to date' }).click()
  await page.getByRole('link', { name: /View all/ }).click()
  const times = page.locator('main time')
  await expect(times).toHaveCount(7)
  await expect(times.first()).toHaveAttribute('datetime', '2026-03-08')
  await expect(times.last()).toHaveAttribute('datetime', '2026-03-14')
  await page.getByRole('link', { name: /Sun, Mar 8/ }).click()
  await page.getByRole('link', { name: 'Help, privacy & terms', exact: true }).click()
  await page.getByRole('button', { name: 'Try an example week', exact: true }).click()
  await expect(page.getByText('50%')).toBeVisible()
  await expect(page.getByText('9:30 AM')).toBeVisible()
  await checkLayout(page)
})
