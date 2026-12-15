import { test, expect, chromium, type Page } from '@playwright/test'

async function createNote(page: Page) {
  await page.goto('./#/notebook')
  await page.getByRole('button',{name:'New note',exact:true}).click()
  await page.getByRole('textbox',{name:'Note body'}).fill('Saved start')
  await expect(page.getByText('Saved',{exact:true})).toBeVisible()
}
async function failPlannerWrite(page: Page, alsoStage = false) {
  await page.evaluate(also => {
    const put = IDBObjectStore.prototype.put
    IDBObjectStore.prototype.put = function(...args: Parameters<typeof put>) {
      if (this.name === 'settings' || (also && this.name === 'notebookDrafts'))
        throw new DOMException('QA only quota failure', 'QuotaExceededError')
      return put.apply(this,args)
    }
  },alsoStage)
}
test('unsaved Notebook image and text recover across tab closure before canonical save',async({page,context})=>{
  await createNote(page)
  await failPlannerWrite(page)
  await page.getByRole('textbox',{name:'Note body'}).fill('Edited with image')
  await page.getByLabel('Notebook image').setInputFiles('tests/fixtures/garden.png')
  await expect(page.getByText(/Save failed.*Local recovery copy with images available\./)).toBeVisible()
  await page.close({runBeforeUnload:false})
  const reopened = await context.newPage()
  await reopened.goto('./#/notebook')
  const body = reopened.getByRole('textbox',{name:'Note body'})
  await expect(body).toHaveText('Saved start')
  await expect(body.locator('img')).toHaveCount(0)
  const imageDrafts = reopened.getByRole('region',{name:'Notebook image recovery drafts'})
  await expect(imageDrafts).toContainText('Edited with image')
  await imageDrafts.getByRole('button',{name:'Recover image draft'}).click()
  await expect(body.locator('img')).toBeVisible()
  await expect(reopened.getByText('Saved',{exact:true})).toBeVisible()
  await expect(imageDrafts).toHaveCount(0)
  await reopened.reload()
  await expect(body).toContainText('Edited with image')
  await expect(body.locator('img')).toBeVisible()
})
test('combined canonical and image staging failures do not claim durable recovery',async({page})=>{
  await createNote(page)
  await failPlannerWrite(page,true)
  await page.getByLabel('Notebook image').setInputFiles('tests/fixtures/garden.png')
  await expect(page.getByText(/Save failed.*Latest recovery copy unavailable/)).toBeVisible()
  await expect(page.getByRole('button',{name:'Download unsaved changes'})).toBeVisible()
  await page.reload()
  await expect(page.getByRole('region',{name:'Notebook image recovery drafts'})).toHaveCount(0)
  await expect(page.getByRole('textbox',{name:'Note body'})).toHaveText('Saved start')
})

test('image recovery bytes survive restarting the browser process with the same profile',async({baseURL},info)=>{
  if (!baseURL) throw Error('Preview URL missing.') 
  const launch = () => chromium.launchPersistentContext(info.outputPath('recovery-profile'), {
    ...info.project.use.launchOptions, headless:true, baseURL,
  })
  const first = await launch()
  try {
    const page = await first.newPage()
    await createNote(page)
    await failPlannerWrite(page)
    await page.getByLabel('Notebook image').setInputFiles('tests/fixtures/garden.png')
    await expect(page.getByText(/Save failed.*Local recovery copy with images available/)).toBeVisible()
  } finally { await first.close() }
  const second = await launch()
  try {
    const page = await second.newPage()
    await page.goto('./#/notebook')
    const recovery = page.getByRole('region',{name:'Notebook image recovery drafts'})
    await expect(recovery).toContainText('1 staged image')
    await page.screenshot({path:info.outputPath('durable-image-recovery-after-restart.png'),fullPage:true})
    await recovery.getByRole('button',{name:'Recover image draft'}).click()
    const image = page.getByRole('textbox',{name:'Note body'}).locator('img')
    await expect(image).toBeVisible()
    expect(await image.evaluate(async (node: HTMLImageElement) => { await node.decode(); return node.naturalWidth })).toBeGreaterThan(0)
    await expect(page.getByText('Saved',{exact:true})).toBeVisible()
  } finally { await second.close() }
})
