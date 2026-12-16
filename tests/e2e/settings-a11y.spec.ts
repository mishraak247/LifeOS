import { expect, test } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

test('Settings jumps to offline controls with keyboard focus and keeps navigation editing usable', async ({ page }) => {
  await page.goto('./#/settings')
  const sections = page.getByRole('navigation', { name: 'Settings sections' })
  const offline = sections.getByRole('button', { name: 'Offline & installation', exact: true })
  await expect(offline).toBeVisible()
  await offline.press('Enter')
  await expect(offline).toHaveAttribute('aria-current', 'location')
  const heading = page.getByRole('heading', { name: 'Offline & installation', exact: true })
  await expect(heading).toBeFocused()
  await expect(heading).toBeInViewport()
  await page.keyboard.press('Tab')
  await expect(page.getByRole('button', { name: 'Prepare offline / check for updates' })).toBeFocused()

  await sections.getByRole('button', { name: 'Navigation', exact: true }).press('Enter')
  const panel = page.locator('#settings-navigation')
  await expect(panel.getByRole('heading', { name: 'Navigation' })).toBeFocused()
  const input = panel.getByRole('textbox', { name: 'Tasks menu name' })
  await input.fill('Personal tasks')
  const { panelWidth, formWidth, display } = await panel.evaluate(element => ({
    panelWidth: element.clientWidth,
    formWidth: element.querySelector('form')!.clientWidth,
    display: getComputedStyle(element.querySelector('.nav-pref-show')!).display,
  }))
  expect(formWidth / panelWidth).toBeGreaterThan(.80)
  expect(display).toBe('flex')
  await panel.getByRole('button', { name: 'Save navigation' }).press('Enter')
  await expect(panel.getByRole('status')).toHaveText('Navigation preferences saved.')
})

test('keyboard focus remains distinguishable from selected appearance in Light and Dark', async ({ page }) => {
  await page.goto('./#/settings')
  const sections = page.getByRole('navigation', { name: 'Settings sections' })
  for (const theme of ['Light', 'Dark']) {
    await page.getByRole('combobox', { name: 'Theme', exact: true }).selectOption(theme)
    await page.getByRole('button', { name: 'Save settings' }).click()
    await expect(page.getByText('Settings saved', { exact: true })).toBeVisible()
    const appearance = page.locator('#settings-appearance')
    const themes = appearance.getByRole('group', { name: 'Appearance previews' })
    const accent = appearance.getByRole('button', { name: 'Orange accent' })
    const selected = themes.getByRole('button', { name: theme, exact: true })
    await sections.getByRole('button', { name: 'Appearance', exact: true }).press('Enter')
    await expect(selected).toHaveAttribute('aria-pressed', 'true')
    await expect(selected).toHaveCSS('outline-width', '2px')
    await page.keyboard.press('Tab')
    if (theme === 'Dark') await page.keyboard.press('Tab')
    await expect(selected).toBeFocused()
    await expect(selected).toHaveCSS('outline-width', '3px')
    await expect(selected).toHaveCSS('outline-offset', '4px')
    await appearance.getByRole('button', { name: 'Butter accent' }).focus()
    await page.keyboard.press('Tab')
    await expect(accent).toHaveAttribute('aria-pressed', 'true')
    await expect(accent).toBeFocused()
    await expect(accent).toHaveCSS('outline-width', '3px')
    await expect(accent).toHaveCSS('outline-offset', '4px')
    if (test.info().project.name === 'desktop') {
      const result = await new AxeBuilder({ page }).include('.settings-workspace')
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()
      expect(result.violations.map(({ id, nodes }) => [id, nodes.map(node => node.target)])).toEqual([])
    }
  }
})
