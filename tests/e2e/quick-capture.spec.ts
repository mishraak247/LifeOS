import { expect, test, type Page } from '@playwright/test'

async function openQuickAdd(page: Page) {
  const menu = page.getByRole('button', { name: 'Open navigation', exact: true })
  if (await menu.isVisible()) await menu.click()
  await page.getByRole('button', { name: 'Quick add', exact: true }).click()
  return page.getByRole('dialog', { name: 'Quick add', exact: true })
}

test('Quick Add previews a local date and time without a write until task save', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-16T21:30:00Z'))
  await page.goto('/#/tasks?date=2026-12-18')
  const quick = await openQuickAdd(page)
  const sentence = 'Meeting next to the park tomorrow at 3pm'
  await quick.getByLabel('Task in a few words').fill(sentence)
  await quick.getByRole('button', { name: 'Review task details' }).click()
  await expect(quick.getByText('2026-12-17', { exact: true })).toBeVisible()
  await expect(quick.getByText('15:00', { exact: true })).toBeVisible()
  await expect(quick.getByText('Meeting next to the park', { exact: true })).toBeVisible()
  await quick.getByRole('button', { name: 'Open task editor' }).click()
  const editor = page.getByRole('dialog', { name: 'Add task' })
  await expect(editor.getByLabel('Task title')).toHaveValue('Meeting next to the park')
  await expect(editor.getByLabel('Due date')).toHaveValue('2026-12-17')
  await expect(editor.getByLabel('Time (optional)')).toHaveValue('15:00')
  await editor.getByRole('button', { name: 'Cancel' }).click()
  await page.goto('/#/tasks?date=2026-12-17')
  await expect(page.getByText('Meeting next to the park', { exact: true })).toHaveCount(0)

  await openQuickAdd(page)
  await quick.getByLabel('Task in a few words').fill(sentence)
  await quick.getByRole('button', { name: 'Review task details' }).click()
  await quick.getByRole('button', { name: 'Open task editor' }).click()
  await editor.getByRole('button', { name: 'Save task' }).click()
  await expect(editor).toHaveCount(0)
  await expect(page.getByText('Meeting next to the park', { exact: true })).toBeVisible()
  await page.reload()
  await expect(page.getByText('Meeting next to the park', { exact: true })).toHaveCount(1)
})

test('quick capture retains ambiguous wording and leaves the existing Task shortcut available', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-16T21:30:00Z'))
  await page.goto('/#/tasks?date=2026-12-18')
  const quick = await openQuickAdd(page)
  await expect(quick.getByRole('button', { name: 'Task', exact: true })).toBeVisible()
  const sentence = 'Call tomorrow at 5'
  await quick.getByLabel('Task in a few words').fill(sentence)
  await quick.getByRole('button', { name: 'Review task details' }).click()
  await expect(quick.getByText('Not inferred', { exact: true })).toHaveCount(2)
  await quick.getByRole('button', { name: 'Open task editor' }).click()
  const editor = page.getByRole('dialog', { name: 'Add task' })
  await expect(editor.getByLabel('Task title')).toHaveValue(sentence)
  await expect(editor.getByLabel('Due date')).toHaveValue('2026-12-18')
  await expect(editor.getByLabel('Time (optional)')).toHaveValue('')
  await editor.getByRole('button', { name: 'Cancel' }).click()
  await expect(page.getByText(sentence, { exact: true })).toHaveCount(0)
})
