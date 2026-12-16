import { expect, test } from '@playwright/test'

test('Work week adds a dated task and keyboard date move persists in Calendar', async ({page}) => {
  await page.goto('./#/work?date=2026-12-16')
  await page.getByRole('button', {name:'Daily plan',exact:true}).click()
  await page.getByRole('button', {name:'High',exact:true}).click()
  await page.getByRole('button', {name:'Week',exact:true}).click()
  await expect(page.locator('[data-work-date]')).toHaveCount(7)
  await page.getByRole('button',{name:'Plan task on 2026-12-17'}).click()
  const title = page.getByLabel('Work task',{exact:true})
  await expect(title).toBeFocused()
  await title.fill('Parity project task')
  await page.getByRole('button',{name:'Add work task',exact:true}).click()
  const original = page.locator('[data-work-date="2026-12-17"]')
  await expect(original.getByRole('checkbox',{name:'Parity project task'})).toBeVisible()
  await expect(original.getByText('High 1',{exact:true})).toBeVisible()
  await original.getByText('Move to date',{exact:true}).focus()
  await page.keyboard.press('Enter')
  await original.getByLabel('New date for Parity project task').fill('2026-12-15')
  await original.getByRole('button',{name:'Move task',exact:true}).click()
  await expect(original.getByRole('checkbox',{name:'Parity project task'})).toHaveCount(0)

  await page.goto('./#/calendar?date=2026-12-16')
  await expect(page.locator('.mini .in-selected-week')).toHaveCount(7)
  await expect(page.getByRole('button',{name:'15 · Open 2026-12-15'})).toHaveAttribute('aria-description','Task')
  const moved = page.locator('[data-date="2026-12-15"]')
  await expect(moved.getByRole('checkbox',{name:'Parity project task'})).toBeVisible()
  if (test.info().project.name === 'desktop') {
    await moved.getByText('Move to date',{exact:true}).dragTo(page.locator('[data-date="2026-12-16"]'))
    await expect(moved.getByRole('checkbox',{name:'Parity project task'})).toHaveCount(0)
    await expect(page.locator('[data-date="2026-12-16"]').getByRole('checkbox',{name:'Parity project task'})).toBeVisible()
  }
  await page.goto('./#/work?date=2026-12-16')
  await page.getByRole('button',{name:'Daily plan',exact:true}).click()
  await expect(page.getByRole('button',{name:'High',exact:true})).toHaveAttribute('aria-pressed','true')
})

test('Calendar mini day opens event creation and keeps the existing views', async ({page}) => {
  await page.goto('./#/calendar?date=2026-12-16')
  if (test.info().project.name==='desktop') {
    await page.getByRole('button',{name:'16 · Open 2026-12-16'}).dblclick()
    await expect(page.getByRole('dialog')).toBeVisible()
    await page.keyboard.press('Escape')
  }
  for (const mode of ['Month','Week','Day','Agenda']) {
    const button=page.getByRole('button',{name:mode,exact:true})
    await button.click()
    await expect(button).toHaveAttribute('aria-pressed','true')
  }
})
