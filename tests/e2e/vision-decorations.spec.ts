import { expect, test } from '@playwright/test'

test('adds original clip and botanical decorations, saves them, and exports a PNG', async ({ page }) => {
  await page.goto('./#/vision')
  await page.getByRole('button',{name:'Create a vision board',exact:true}).click()
  await page.getByText('Decorations', { exact: true }).click()
  const choices = page.getByRole('group', {name:'Board decorations'})
  for (const name of ['Paper clip','Binder clip','Leaf sprig','Pressed flower','Daisy','Music note']) {
    await choices.getByRole('button',{name,exact:true}).click()
  }
  const canvas = page.getByRole('group',{name:'Vision board canvas'})
  await expect(canvas.locator('[data-decoration]')).toHaveCount(6)
  await expect(page.getByText('Saved locally.',{exact:true})).toBeVisible()
  await page.reload()
  await expect(canvas.locator('[data-decoration]')).toHaveCount(6)
  await expect(canvas.locator('[data-decoration="leaf-sprig"]')).toHaveCount(1)
  const save = page.waitForEvent('download')
  await page.getByRole('button',{name:'Download PNG',exact:true}).click()
  expect((await save).suggestedFilename()).toMatch(/\.png$/)
})

test('Rules is available from the primary navigation', async ({ page }) => {
  await page.goto('./#/money')
  if (await page.getByRole('button',{name:'Open navigation'}).isVisible()) {
    await page.getByRole('button',{name:'Open navigation'}).click()
  }
  await page.getByRole('link',{name:'Rules',exact:true}).click()
  await expect(page.getByRole('heading',{name:'Life rules',exact:true})).toBeVisible()
})
