import { test, expect } from '@playwright/test'

test('Today includes numeric tracker targets and updates after recording a value', async ({page}) => {
  await page.goto('./#/trackers?date=2026-12-15')
  await page.getByRole('button',{name:'New numeric tracker'}).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Name',{exact:true}).fill('Daily reading')
  await dialog.getByLabel('Daily target').fill('1')
  await page.getByRole('button',{name:'Save tracker'}).click()
  await expect(dialog).toHaveCount(0)
  await page.goto('./#/?date=2026-12-15')
  await expect(page.locator('.hero')).toContainText('0 of 1 complete')
  await page.getByRole('link',{name:/Numeric trackers/}).click()
  await page.getByRole('button',{name:'Increase Daily reading'}).click()
  await expect(page.getByLabel('Daily reading daily progress')).toHaveAttribute('value','100')
  await page.goto('./#/?date=2026-12-15')
  await expect(page.locator('.hero')).toContainText('1 of 1 complete')
  await expect(page.locator('.hero')).toContainText('Trackers 1/1')
})
