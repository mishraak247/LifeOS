import {test,expect} from '@playwright/test'
test('two failed notebook sessions remain separately recoverable after closing',async({page,context},info)=>{
  await page.goto('./#/notebook')
  await page.getByRole('button',{name:'New note',exact:true}).click()
  await expect(page.getByRole('textbox',{name:'Note body'})).toBeVisible()
  const second=await context.newPage()
  await second.goto(page.url())
  await expect(second.getByRole('textbox',{name:'Note body'})).toBeVisible()
  for(const p of [page,second])await p.evaluate(()=>{
    const put=IDBObjectStore.prototype.put
    IDBObjectStore.prototype.put=function(...args:Parameters<typeof put>){
      if(this.name==='settings')throw new DOMException('QA injected save failure','QuotaExceededError')
      return put.apply(this,args)
    }
  })
  await page.getByRole('textbox',{name:'Note body'}).fill('QA draft A')
  await second.getByRole('textbox',{name:'Note body'}).fill('QA draft B')
  for(const p of [page,second])await expect(p.getByText(/Save failed/)).toBeVisible()
  await expect(second.getByRole('button',{name:'Download unsaved changes'})).toBeVisible()
  await second.screenshot({path:info.outputPath('dual-draft-failure.png'),fullPage:true})
  await second.close()
  await page.reload()
  await expect(page.getByRole('region',{name:'Notebook recovery drafts'})).toContainText('QA draft A')
  await expect(page.getByRole('region',{name:'Notebook recovery drafts'})).toContainText('QA draft B')
  await expect(page.getByRole('textbox',{name:'Note body'})).not.toContainText('QA draft')
  await expect(page.getByRole('button',{name:'Discard draft',exact:true})).toHaveCount(2)
  page.once('dialog',d=>d.accept())
  await page.getByRole('button',{name:'Discard draft',exact:true}).first().click()
  await expect(page.getByRole('button',{name:'Discard draft',exact:true})).toHaveCount(1)
})

test('emergency export preserves a readable image when the other encoding fails',async({page},info)=>{
  await page.goto('./#/notebook')
  await page.getByRole('button',{name:'New note',exact:true}).click()
  const body=page.getByRole('textbox',{name:'Note body'})
  await body.fill('QA partial image export')
  await page.getByLabel('Notebook image').setInputFiles('tests/fixtures/garden.png')
  await expect(body.locator('img')).toHaveCount(1)
  await expect(page.getByText('Saved',{exact:true})).toBeVisible()
  await page.evaluate(()=>{
    const put=IDBObjectStore.prototype.put
    IDBObjectStore.prototype.put=function(...args:Parameters<typeof put>){
      if(this.name==='settings')throw new DOMException('QA injected save failure','QuotaExceededError')
      return put.apply(this,args)
    }
  })
  // Move the caret past the first image. Inserting with its node selected
  // replaces that image; this test needs two distinct referenced assets.
  await body.click()
  await page.keyboard.press('Control+End')
  await page.keyboard.insertText(' · second image')
  await page.getByLabel('Notebook image').setInputFiles('tests/fixtures/garden.png')
  await expect(body.locator('img')).toHaveCount(2)
  await expect(page.getByText(/Save failed/)).toBeVisible()
  await page.evaluate(()=>{
    const read=FileReader.prototype.readAsDataURL
    let calls=0
    FileReader.prototype.readAsDataURL=function(blob){
      if(++calls===2)throw new DOMException('QA unreadable image','NotReadableError')
      return read.call(this,blob)
    }
  })
  const event=page.waitForEvent('download')
  await page.getByRole('button',{name:'Download unsaved changes'}).click()
  const download=await event
  expect(download.suggestedFilename()).toBe('LifeOS-unsaved-note-partial.json')
  const exported=JSON.parse(await (await import('node:fs/promises')).readFile(await download.path(),'utf8'))
  expect(JSON.stringify(exported.doc)).toContain('QA partial image export')
  expect(exported.assets).toHaveLength(1)
  expect(exported.missingAssets).toHaveLength(1)
  expect(exported.missingAssets[0].id).not.toBe(exported.assets[0].id)
  expect(JSON.stringify(exported.doc)).toContain(exported.missingAssets[0].id)
  expect(await page.evaluate(async(data:string)=>{
    const img=new Image();img.src=data;await img.decode();return img.naturalWidth
  },exported.assets[0].data)).toBeGreaterThan(0)
  await expect(page.getByText(/Partial download requested: 1 image\(s\) included; 1 image\(s\) missing/)).toBeVisible()
  await expect(page.getByText(/Save failed/)).toBeVisible()
  await page.screenshot({path:info.outputPath('partial-image-export.png'),fullPage:true})
})
