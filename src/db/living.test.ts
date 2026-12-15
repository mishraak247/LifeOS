import { it, expect } from 'vitest'
import Dexie from 'dexie'
import { PlannerDB } from './repository'
import { blank, parseBackup, validate } from './schema'
import { addProducts, addRecipe, copyDays, makeMeal, makeRecipe, makeList } from '../features/living/domain'
import { checkDocument } from './document'
const id = () => crypto.randomUUID(),
  date = '2026-12-14'
const product = {
  id: id(),
  title: 'Soap',
  category: 'Care',
  quantity: 1,
  photo: '',
  notes: '',
  buy: true,
}
it('upgrades v3 without changing products or revision and accepts M2 JSON', async () => {
  const old = new Dexie(id())
  old.version(3).stores({
    tasks: 'id,date,order,category,projectId',
    logs: '[taskId+date],taskId,date',
    events: 'id,date,end',
    projects: 'id,deadline',
    habits: 'id',
    checks: '[habitId+date],date',
    products: 'id',
    settings: 'id',
  })
  await old.table('products').put(product)
  await old.table('settings').put({ id: 'local', revision: 7, value: blank().settings })
  old.close()
  const db = new PlannerDB(old.name),
    s = await db.load()
  expect(s.products).toEqual([product])
  expect(await db.table('settings').get('local')).toMatchObject({
    revision: 7,
  })
  expect(
    parseBackup(
      JSON.stringify({
        version: 2,
        planner: {
          tasks: [],
          logs: [],
          settings: s.settings,
          events: [],
          projects: [],
          habits: [],
          checks: [],
          products: [product],
        },
      }),
    ),
  ).toEqual(s)
  await db.delete()
})
it('deduplicates purchases by list and product and rejects broken links', () => {
  const s = blank(),
    list = makeList(date)
  s.lists.push(list)
  s.products.push(product)
  addProducts(s, list.id)
  addProducts(s, list.id)
  expect(s.items).toHaveLength(1)
  expect(() => validate({ ...s, products: [] })).toThrow()
})
it('scales servings, combines like units only and does not count a source twice', () => {
  const s = blank(),
    list = makeList(date),
    r = makeRecipe()
  r.title = 'Dough'
  r.servings = 2
  r.ingredients = ['g', 'g', 'cups'].map((unit) => ({
    id: id(),
    title: 'Flour',
    quantity: 2,
    unit,
  }))
  s.lists.push(list)
  s.recipes.push(r)
  addRecipe(s, list.id, r, 4)
  addRecipe(s, list.id, r, 4)
  expect(validate(s).items.map((i) => i.quantity)).toEqual([8, 4])
})
it('copies selected days idempotently and preserves unrelated meals', () => {
  const s = blank(),
    meal = { ...makeMeal(date, 'Lunch'), title: 'Soup' }
  s.meals.push(meal)
  copyDays(s, [date], 7, false)
  copyDays(s, [date], 7, false)
  expect(s.meals).toHaveLength(2)
  expect(s.meals[1]?.date).toBe('2026-12-21')
  expect(s.meals[1]?.id).not.toBe(meal.id)
})
it('rejects unsafe links, external images and unknown document nodes', () => {
  for (const node of [
    { type: 'script' },
    { type: 'image', attrs: { src: 'https://example.com/x' } },
    {
      type: 'paragraph',
      content: [
        {
          type: 'text',
          text: 'Hello',
          marks: [{ type: 'link', attrs: { href: 'javascript:alert(1)' } }],
        },
      ],
    },
  ])
    expect(() => checkDocument({ type: 'doc', content: [node] })).toThrow()
})
it('rolls back a new shopping list and its items on quota failure', async () => {
  const db = new PlannerDB(id()),
    s = blank()
  s.products.push(product)
  await db.save(s)
  const l = makeList(date)
  s.lists.push(l)
  addProducts(s, l.id)
  db.table('items').hook('creating', () => {
    throw Error('Quota')
  })
  await expect(db.save(s)).rejects.toThrow()
  expect(await db.load()).toEqual({ ...blank(), products: [product] })
  await db.delete()
})
it('rejects invalid folder ancestry and missing image IDs', () => {
  const s = blank(),
    key = id()
  s.folders.push({ id: key, title: 'Folder', parent: key })
  expect(() => validate(s)).toThrow()
  expect(() => validate({ ...blank(), products: [{ ...product, photo: key }] })).toThrow()
})
