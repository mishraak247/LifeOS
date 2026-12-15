import { test, expect } from '@playwright/test'

test('public user can save a note and photo, prepare offline and edit after a cold reload',async({page,context})=>{
  test.setTimeout(90000)
  await page.goto('./#/notebook')
  await page.getByRole('button',{name:'New note',exact:true}).click()
  const body=page.getByRole('textbox',{name:'Note body'})
  await body.fill('Compatibility note')
  await page.getByLabel('Notebook image').setInputFiles('tests/fixtures/garden.png')
  await expect(body.locator('img')).toHaveCount(1)
  await expect(page.getByText('Saved',{exact:true})).toBeVisible()
  await page.goto('./#/settings')
  await page.getByRole('button',{name:'Prepare offline / check for updates'}).click()
  await expect(page.getByText('Offline ready — this release is cached on this device.')).toBeVisible({timeout:45000})
  try {
    await context.setOffline(true)
    await page.reload()
    await expect(page.getByRole('heading',{name:'Settings',exact:true})).toBeVisible()
    await page.goto('./#/notebook')
    await expect(body).toContainText('Compatibility note')
    const photo=body.locator('img')
    await expect(photo).toBeVisible()
    expect(await photo.evaluate(async(img:HTMLImageElement)=>{await img.decode();return img.naturalWidth})).toBeGreaterThan(0)
    await body.fill('Edited entirely offline')
    await expect(body.locator('img')).toHaveCount(0)
    await expect(page.getByText('Saved',{exact:true})).toBeVisible()
    await page.reload()
    await expect(body).toHaveText('Edited entirely offline')
  } finally { await context.setOffline(false) }
})

test('unavailable service worker API disables installation without disabling the planner',async({page})=>{
  await page.addInitScript(()=>{
    Object.defineProperty(navigator,'serviceWorker',{configurable:true,value:undefined})
  })
  await page.goto('./#/settings')
  await expect(page.getByText(/Offline installation is unavailable in this browser or context/)).toBeVisible()
  await expect(page.getByRole('button',{name:'Prepare offline / check for updates'})).toBeDisabled()
  await page.goto('./#/notebook')
  await page.getByRole('button',{name:'New note',exact:true}).click()
  const body=page.getByRole('textbox',{name:'Note body'})
  await body.fill('Saved without service worker')
  await expect(page.getByText('Saved',{exact:true})).toBeVisible()
  await page.reload()
  await expect(body).toHaveText('Saved without service worker')
})


test('image recovery remains durable when IndexedDB rejects Blob storage',async({page})=>{
  await page.addInitScript(()=>{
    const put=IDBObjectStore.prototype.put
    const add=IDBObjectStore.prototype.add
    const containsBlob=(v:unknown):boolean=>v instanceof Blob || (v!==null&&typeof v==='object'&&!(v instanceof ArrayBuffer)&&Object.values(v).some(containsBlob))
    IDBObjectStore.prototype.put=function(...args:Parameters<typeof put>){
      if(containsBlob(args[0]))throw new DOMException('Synthetic Blob serialization rejection','UnknownError')
      return put.apply(this,args)
    }
    IDBObjectStore.prototype.add=function(...args:Parameters<typeof add>){
      if(containsBlob(args[0]))throw new DOMException('Synthetic Blob serialization rejection','UnknownError')
      return add.apply(this,args)
    }
  })
  await page.goto('./#/notebook')
  await page.getByRole('button',{name:'New note',exact:true}).click()
  const body=page.getByRole('textbox',{name:'Note body'})
  await body.fill('Original text')
  await expect(page.getByText('Saved',{exact:true})).toBeVisible()
  await page.evaluate(()=>{
    const put=IDBObjectStore.prototype.put
    IDBObjectStore.prototype.put=function(...args:Parameters<typeof put>){
      if(this.name==='settings')throw new DOMException('Synthetic write failure','QuotaExceededError')
      return put.apply(this,args)
    }
  })
  await page.getByLabel('Notebook image').setInputFiles('tests/fixtures/garden.png')
  await expect(body.locator('img')).toHaveCount(1)
  await expect(page.getByText(/Save failed.*Local recovery copy with images available/)).toBeVisible()
  await page.reload()
  const recovery=page.getByRole('region',{name:'Notebook image recovery drafts'})
  await expect(recovery).toContainText('1 staged image')
  // Hold image decode while recovering to ensure the old save status cannot
  // be shown as if the requested recovery were already persisted.
  await page.evaluate(()=>{
    const original=window.createImageBitmap
    const gate=new Promise<void>(resolve=>window.addEventListener('test-release-image-decode',()=>resolve(),{once:true}))
    window.createImageBitmap=new Proxy(original,{
      async apply(target, thisArg, args){
        await gate
        return Reflect.apply(target,thisArg,args)
      },
    })
  })
  await recovery.getByRole('button',{name:'Recover image draft'}).click()
  await expect(page.getByText('Restoring image draft…',{exact:true})).toBeVisible()
  await expect(page.getByText('Saved',{exact:true})).not.toBeVisible()
  await page.evaluate(()=>window.dispatchEvent(new Event('test-release-image-decode')))
  await expect(page.getByText('Saved',{exact:true})).toBeVisible()
  await expect(recovery).toHaveCount(0)
  await page.reload()
  await expect(body.locator('img')).toBeVisible()
  expect(await body.locator('img').evaluate(async(img:HTMLImageElement)=>{await img.decode();return img.naturalWidth})).toBeGreaterThan(0)
})
