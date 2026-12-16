import { expect, test } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const start = OscillatorNode.prototype.start
    OscillatorNode.prototype.start = function (...args) {
      document.documentElement.dataset.chimes = String(Number(document.documentElement.dataset.chimes ?? 0) + 1)
      return start.apply(this, args)
    }
  })
  await page.clock.install({ time: new Date('2026-12-15T14:15:00Z') })
})

test('the opt-in standalone chime sounds once on visible completion', async ({ page }) => {
  await page.goto('./#/timer')
  const panel = page.getByRole('article', { name: 'Standalone countdown' })
  const chime = panel.getByRole('button', { name: 'Completion chime', exact: true })
  await expect(chime).toHaveAttribute('aria-pressed', 'false')
  await panel.getByRole('button', { name: 'Test sound', exact: true }).click()
  await expect(page.locator('html')).toHaveAttribute('data-chimes', '1')
  await expect(chime).toHaveAttribute('aria-pressed', 'false')
  await chime.click()
  await expect(chime).toHaveAttribute('aria-pressed', 'true')
  await panel.getByLabel('Duration (min)').fill('0')
  await panel.getByLabel('Duration (sec)').fill('2')
  await panel.getByRole('button', { name: 'Start countdown' }).click()
  await page.clock.runFor(2500)
  await expect(panel.getByRole('status')).toHaveText('Time is up')
  await expect(page.locator('html')).toHaveAttribute('data-chimes', '2')
  await page.clock.runFor(2500)
  await expect(page.locator('html')).toHaveAttribute('data-chimes', '2')
  await page.reload()
  await expect(panel.getByRole('status')).toHaveText('Time is up')
  await expect(chime).toHaveAttribute('aria-pressed', 'false')
  expect(await page.locator('html').getAttribute('data-chimes')).toBeNull()
})

test('workout chime does not catch up after hidden expiry', async ({ page }) => {
  await page.goto('./#/fitness')
  const panel = page.getByRole('article', { name: 'Workout interval timer' })
  const chime = panel.getByRole('button', { name: 'Completion chime', exact: true })
  await chime.click()
  await expect(chime).toHaveAttribute('aria-pressed', 'true')
  await panel.getByLabel('Work seconds').fill('2')
  await panel.getByLabel('Rounds').fill('1')
  await panel.getByRole('button', { name: 'Start workout timer' }).click()
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true })
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await page.clock.runFor(2500)
  await page.evaluate(() => {
    Reflect.deleteProperty(document, 'visibilityState')
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await expect(panel.getByRole('status')).toHaveText('Time is up')
  expect(await page.locator('html').getAttribute('data-chimes')).toBeNull()
})
