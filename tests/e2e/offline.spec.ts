import { expect, test } from '@playwright/test'

test('opt-in offline installation supports a cold reload and previously unopened modules', async ({ page, context }) => {
  await page.goto('./#/settings')
  await expect(page.getByRole('heading', {name:'Settings', exact:true})).toBeVisible()
  await page.getByRole('button',{name:'Prepare offline / check for updates'}).click()
  await expect(page.getByText('Offline ready — this release is cached on this device.')).toBeVisible({timeout:45000})
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('heading',{name:'Settings',exact:true})).toBeVisible()
  await page.goto('./#/notebook')
  await expect(page.getByRole('heading',{name:'Notebook',exact:true})).toBeVisible()
  await page.getByRole('button',{name:'New note',exact:true}).click()
  const body=page.getByRole('textbox',{name:'Note body'})
  await body.fill('First Notebook visit offline')
  await expect(page.getByText('Saved',{exact:true})).toBeVisible()
  await page.goto('./#/vision')
  await expect(page.getByRole('heading',{name:/Vision board/i}).first()).toBeVisible()
  await page.getByRole('button',{name:'Create a vision board'}).click()
  await page.getByRole('button',{name:'Sticky note',exact:true}).click()
  await expect(page.getByText('Saved locally.',{exact:true})).toBeVisible()
  await page.goto('./#/timer')
  await expect(page.getByRole('heading',{name:'Focus Timer'})).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading',{name:'Focus Timer'})).toBeVisible()
  await page.goto('./#/notebook')
  await expect(body).toHaveText('First Notebook visit offline')
  await context.setOffline(false)
})

test('header stays within narrow phone and tablet viewports', async ({page}) => {
  for (const width of [320,390,768,1024,1280]) {
    await page.setViewportSize({width,height:900})
    await page.goto('./')
    await expect(page.locator('.wordmark')).toBeVisible()
    expect(await page.locator('.header-inner').evaluate(e=>e.scrollWidth<=e.clientWidth)).toBe(true)
    if(width <= 680) {
      await page.getByRole('button',{name:'Open navigation'}).click()
      await expect(page.getByRole('dialog',{name:'Navigation'})).toBeVisible()
      await expect(page.getByRole('link',{name:'Settings',exact:true})).toBeVisible()
      await page.getByRole('button',{name:'Close',exact:true}).click()
    }
  }
})
