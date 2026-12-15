import { expect, test } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

test('new users can find help, privacy, install and recovery guidance', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('link', { name: 'Get started' }).click()
  await expect(page.getByRole('heading', { name: 'Your first day with LifeOS' })).toBeVisible()
  await page.getByText('How do I back up or move my planner?').click()
  await expect(page.getByText(/Every week and before an upgrade/)).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Privacy policy' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Install and use offline' })).toBeVisible()
  const scan = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()
  expect(scan.violations.map((v) => [v.id, v.nodes.map((n) => n.target)])).toEqual([])
  await page.getByRole('link', { name: 'Personalize LifeOS' }).click()
  await expect(page.getByRole('heading', { name: 'Settings', exact: true })).toBeVisible()
})

test('independent browser profiles retain separate datasets and regional preferences', async ({
  browser,
  baseURL,
}) => {
  test.setTimeout(60000)
  const profiles = await Promise.all([
    browser.newContext({ locale: 'fr-FR', timezoneId: 'Europe/Paris' }),
    browser.newContext({ locale: 'en-IN', timezoneId: 'Asia/Kolkata' }),
  ])
  try {
    const pages = await Promise.all(profiles.map((context) => context.newPage()))
    for (const [index, p] of pages.entries()) {
      await p.goto(baseURL + '#/guide')
      await expect(p.getByText(index === 0 ? /fr-FR · Europe\/Paris/ : /en-IN · Asia\/(Kolkata|Calcutta)/)).toBeVisible()
      await p.goto(baseURL + '#/notebook')
      await expect(p.getByText('0 notes', { exact: true })).toBeVisible()
      await p.getByRole('button', { name: 'New note', exact: true }).click()
      await p.locator('.ProseMirror').fill('Private entry ' + index)
      await expect(p.getByText('Saved', { exact: true })).toBeVisible()
    }
    for (const [index, p] of pages.entries()) {
      await p.reload()
      await expect(p.locator('.ProseMirror')).toHaveText('Private entry ' + index)
      await expect(p.getByText('1 note', { exact: true })).toBeVisible()
      await expect(p.getByText('Private entry ' + (1 - index))).toHaveCount(0)
    }
  } finally {
    await Promise.all(profiles.map((context) => context.close()))
  }
})
