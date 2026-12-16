import {test,expect} from '@playwright/test'
test('creates a board, edits and undoes a layer, and reloads saved state',async({page})=>{
  await page.goto('./#/vision')
  await page.getByRole('button',{name:'Create a vision board'}).click()
  await page.getByRole('button',{name:'Sticky note',exact:true}).click()
  await expect(page.locator('.vision-canvas [data-layer]:not([data-editor])')).toHaveCount(1)
  await page.getByRole('button',{name:'Layers and board style'}).click()
  await page.getByLabel('Text',{exact:true}).fill('My future')
  await page.getByLabel('Text',{exact:true}).blur()
  await expect(page.locator('.vision-canvas')).toContainText('My future')
  await page.getByRole('button',{name:'Undo',exact:true}).click()
  await expect(page.locator('.vision-layers')).toContainText('A small step today')
  await page.getByRole('button',{name:'Redo',exact:true}).click()
  await expect(page.locator('.vision-canvas')).toContainText('My future')
  await expect(page.getByText('Saved locally.',{exact:true})).toBeVisible()
  await page.reload();await expect(page.locator('.vision-canvas')).toContainText('My future')
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBe(0)
})


test('cancelled pointer gesture does not persist movement and secondary touches are ignored',async({page})=>{
  // Synthetic pointer events exercise the drag state machine independent of
  // whether the runner has a physical multitouch input device.
  await page.addInitScript(()=>{Element.prototype.setPointerCapture=function(){} })
  await page.goto('./#/vision')
  await page.getByRole('button',{name:'Create a vision board'}).click()
  await page.getByRole('button',{name:'Sticky note',exact:true}).click()
  await expect(page.getByText('Saved locally.',{exact:true})).toBeVisible()
  const layer=page.locator('.vision-canvas g[data-layer]:not([data-editor])').first()
  const before=await layer.getAttribute('transform')
  await layer.evaluate(node=>{
    const send=(name:string,id:number,primary:boolean,x:number,y:number,target:Element=node)=>{
      target.dispatchEvent(new PointerEvent(name,{bubbles:true,cancelable:true,pointerType:'touch',pointerId:id,isPrimary:primary,button:0,clientX:x,clientY:y}))
    }
    const svg=node.closest('svg')!
    send('pointerdown',1,true,100,100)
    send('pointermove',1,true,140,140,svg)
    send('pointerdown',2,false,200,200)
    send('pointerup',2,false,250,250,svg)
    send('pointercancel',1,true,140,140,svg)
  })
  await expect(layer).toHaveAttribute('transform',before!)
  await page.reload()
  await expect(layer).toHaveAttribute('transform',before!)
})

test('board stays usable when ResizeObserver is unavailable',async({page})=>{
  await page.addInitScript(()=>{Object.defineProperty(window,'ResizeObserver',{configurable:true,value:undefined})})
  await page.goto('./#/vision')
  await page.getByRole('button',{name:'Create a vision board'}).click()
  await page.getByRole('button',{name:'Sticky note',exact:true}).click()
  await expect(page.locator('.vision-canvas g[data-layer]:not([data-editor])')).toHaveCount(1)
  await expect(page.locator('.vision-canvas g[data-layer]:not([data-editor]) tspan')).toHaveText(['A small','step today'])
  await expect(page.getByText('Saved locally.',{exact:true})).toBeVisible()
  await page.reload()
  await expect(page.locator('.vision-canvas g[data-layer]:not([data-editor])')).toHaveCount(1)
  await expect(page.locator('.vision-canvas g[data-layer]:not([data-editor]) tspan')).toHaveText(['A small','step today'])
})

test('the board toolbar returns to Notebook and keeps the board intact', async ({ page }) => {
  await page.goto('./#/vision')
  await page.getByRole('button', { name: 'Create a vision board' }).click()
  await expect(page).toHaveURL(/\bboard=/)
  const boardUrl = page.url()
  await page.getByRole('button', { name: 'Sticky note', exact: true }).click()
  await expect(page.locator('.vision-canvas [data-layer]:not([data-editor])')).toHaveCount(1)
  await expect(page.getByText('Saved locally.', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Layers and board style' }).click()
  await page.getByRole('button', { name: 'Board color #d9e6d5' }).click()
  await expect(page.getByRole('button', { name: 'Board color #d9e6d5' })).toHaveAttribute('aria-pressed', 'true')

  const back = page.getByRole('link', { name: 'Back to Notebook' })
  await expect(back).toBeVisible()
  await expect(back).toHaveCSS('min-height', '44px')
  await back.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { name: 'Notebook', exact: true })).toBeVisible()
  await page.goto(boardUrl)
  await expect(page.locator('.vision-canvas [data-layer]:not([data-editor])')).toHaveCount(1)
  await expect(page.locator('.vision-canvas > rect').first()).toHaveAttribute('fill', '#d9e6d5')
})
