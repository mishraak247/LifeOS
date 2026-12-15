import { test, expect } from '@playwright/test'
test('flip clock uses same persisted session as normal timer', async ({page}) => {
  await page.goto('./#/timer')
  await page.getByLabel('Minutes', {exact:true}).fill('11')
  await page.getByRole('button',{name:'Flip clock',exact:true}).click()
  await expect(page.getByRole('timer',{name:/minutes .* seconds/})).toHaveAttribute('aria-label','11 minutes 00 seconds')
  await page.getByRole('button',{name:'Full-screen flip clock'}).click()
  const dialog=page.getByRole('dialog',{name:'Distraction-free focus clock'})
  await expect(dialog).toBeVisible()
  await dialog.getByRole('button',{name:'Start session'}).click()
  await dialog.getByRole('button',{name:'Pause',exact:true}).click()
  const time=await dialog.getByRole('timer').getAttribute('aria-label')
  await dialog.getByRole('button',{name:'Exit focus view'}).click()
  await expect(page.getByRole('timer',{name:/minutes .* seconds/})).toHaveAttribute('aria-label',time!)
  await page.reload()
  await expect(page.getByRole('button',{name:'Resume',exact:true})).toBeVisible()
})
test('full-screen focus fits a narrow mobile viewport',async({page})=>{
  await page.setViewportSize({width:360,height:740})
  await page.goto('./#/timer')
  await page.getByRole('button',{name:'Full-screen flip clock'}).click()
  const dialog=page.getByRole('dialog',{name:'Distraction-free focus clock'})
  await expect(dialog).toBeVisible()
  expect(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBeTruthy()
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
})


test('denied fullscreen request keeps the timer usable',async({page})=>{
  await page.addInitScript(()=>{
    Object.defineProperty(document,'fullscreenEnabled',{configurable:true,value:true})
    Element.prototype.requestFullscreen=async()=>{throw new DOMException('Denied','NotAllowedError')}
  })
  await page.goto('./#/timer')
  await page.getByRole('button',{name:'Full-screen flip clock'}).click()
  const dialog=page.getByRole('dialog',{name:'Distraction-free focus clock'})
  await dialog.getByRole('button',{name:'Toggle browser fullscreen'}).click()
  await expect(dialog.getByText(/Browser fullscreen unavailable/)).toBeVisible()
  await dialog.getByRole('button',{name:'Start session'}).click()
  await expect(dialog.getByRole('button',{name:'Pause',exact:true})).toBeVisible()
  await dialog.getByRole('button',{name:'Pause',exact:true}).click()
  await expect(dialog.getByRole('button',{name:'Resume',exact:true})).toBeVisible()
  await dialog.getByRole('button',{name:'Exit focus view'}).click()
  await expect(page.getByRole('button',{name:'Resume',exact:true})).toBeVisible()
})

test('focus display does not exit fullscreen owned by another element',async({page})=>{
  await page.addInitScript(()=>{
    Object.defineProperty(document,'fullscreenElement',{configurable:true,get:()=>document.documentElement})
    document.exitFullscreen=async()=>{ document.documentElement.dataset.exitCalled='yes' }
  })
  await page.goto('./#/timer')
  await page.getByRole('button',{name:'Full-screen flip clock'}).click()
  const dialog=page.getByRole('dialog',{name:'Distraction-free focus clock'})
  await dialog.getByRole('button',{name:'Toggle browser fullscreen'}).click()
  await expect(dialog.getByText(/Browser fullscreen unavailable/)).toBeVisible()
  await dialog.getByRole('button',{name:'Exit focus view'}).click()
  await expect(dialog).toHaveCount(0)
  expect(await page.locator('html').getAttribute('data-exit-called')).toBeNull()
})
