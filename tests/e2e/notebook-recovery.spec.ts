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
