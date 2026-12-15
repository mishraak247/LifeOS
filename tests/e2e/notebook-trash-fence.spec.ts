import { expect, test, type Page } from '@playwright/test'

const saved = 'Canonical note before Trash'
async function makeNote(page: Page) {
  await page.goto('./#/notebook')
  await page.getByRole('button', { name: 'New note', exact: true }).click()
  await page.getByRole('textbox', { name: 'Note body' }).fill(saved)
  await expect(page.getByText('Saved', { exact: true })).toBeVisible()
}

for (const kind of ['text', 'image'] as const) {
  test(`a pre-trash editor cannot write a new ${kind} recovery draft after restore`, async ({ page, context }, info) => {
    await makeNote(page)
    const restored = await context.newPage()
    await restored.goto(page.url())
    await expect(restored.getByRole('textbox', { name: 'Note body' })).toHaveText(saved)
    restored.once('dialog', dialog => dialog.accept())
    await restored.getByRole('button', { name: 'Trash note' }).click()
    await restored.getByLabel('Show notes').selectOption('Trash')
    await restored.getByRole('button', { name: 'Restore note' }).click()
    await expect(restored.getByRole('textbox', { name: 'Note body' })).toHaveText(saved)
    await expect(restored.getByText('Saved', { exact: true })).toBeVisible()
    if (kind === 'image') {
      await page.getByLabel('Notebook image').setInputFiles('tests/fixtures/garden.png')
      await expect(page.getByRole('textbox', { name: 'Note body' }).locator('img')).toHaveCount(1)
    } else await page.getByRole('textbox', { name: 'Note body' }).fill('Old tab text')
    await expect(page.getByText(/Save failed/)).toBeVisible()
    await expect(page.getByText(/Latest recovery copy unavailable/)).toBeVisible({timeout:3000})
    await expect(page.getByRole('button', { name: 'Download unsaved changes' })).toBeVisible()
    await page.screenshot({ path: info.outputPath('old-tab-cannot-stage.png'), fullPage: true })
    await page.close({ runBeforeUnload: false })
    await restored.reload()
    await expect(restored.getByRole('textbox', { name: 'Note body' })).toHaveText(saved)
    await expect(restored.getByRole('region', { name: 'Notebook recovery drafts', exact: true })).toHaveCount(0)
    await expect(restored.getByRole('region', { name: 'Notebook image recovery drafts' })).toHaveCount(0)
    await restored.getByRole('textbox', { name: 'Note body' }).fill('Fresh tab saves')
    await expect(restored.getByText('Saved', { exact: true })).toBeVisible()
    await restored.reload()
    await expect(restored.getByRole('textbox', { name: 'Note body' })).toHaveText('Fresh tab saves')
  })
}
