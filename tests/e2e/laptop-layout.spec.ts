import { expect, test } from '@playwright/test'

test('compact laptop layout keeps core navigation, primary panels and keyboard focus usable', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'Compact laptop pass only')
  await page.setViewportSize({ width: 1093, height: 614 })
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' })
  const pages = [
    ['/', /Good /],
    ['/calendar', /^Calendar$/],
    ['/groceries', /^Groceries$/],
    ['/care', /^Self-care$/],
    ['/money', /^Money$/],
    ['/settings', /^Settings$/],
  ] as const

  for (const [path, heading] of pages) {
    await page.goto('./#' + path)
    await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible()
    await page.evaluate(() => document.fonts.ready)
    const overflow = await page.evaluate(() =>
      Math.max(document.body.scrollWidth, document.documentElement.scrollWidth) - window.innerWidth
    )
    expect(overflow, 'Horizontal overflow on '+path).toBe(0)
  }

  await page.getByRole('group', { name: 'Appearance previews' }).getByRole('button', { name: 'Light', exact: true }).click()
  await page.getByRole('button', { name: 'Save settings' }).click()
  await expect(page.getByText('Settings saved')).toBeVisible()
  await page.goto('./#/money')
  const quick = page.getByRole('form', { name: 'Quick expense' })
  await expect(quick).toBeVisible()
  await quick.getByRole('textbox', { name: /Amount/ }).focus()
  await page.keyboard.press('Tab')
  await expect(quick.getByLabel('What for?')).toBeFocused()
  await page.screenshot({ path: info.outputPath('lifeos-compact-laptop-money.png'), fullPage: true })
})
