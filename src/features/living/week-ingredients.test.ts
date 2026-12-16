import { expect, it } from 'vitest'
import { makeMeal, makeRecipe } from './domain'
import { weekIngredients } from './week-ingredients'

it('aggregates linked portions, keeps unlike units separate and excludes listed sources', () => {
  const soup = {
    ...makeRecipe(),
    servings: 2,
    ingredients: [{ id: 'soup-flour', title: 'Flour', quantity: 100, unit: 'g' }],
  }
  const bread = {
    ...makeRecipe(),
    ingredients: [
      { id: 'bread-flour', title: ' flour ', quantity: 75, unit: 'g' },
      { id: 'bread-flour-bag', title: 'Flour', quantity: 1, unit: 'kg' },
    ],
  }
  const first = makeMeal('2026-12-14', 'Lunch')
  const second = makeMeal('2026-12-15', 'Lunch')
  const meals = [
    { ...first, recipeId: soup.id },
    { ...second, recipeId: soup.id, servings: 4 },
    { ...first, recipeId: bread.id },
    second,
  ]
  expect(weekIngredients(meals, [soup, bread])).toEqual([
    { title: 'Flour', unit: 'g', quantity: 375, sources: ['soup-flour', 'bread-flour'] },
    { title: 'Flour', unit: 'kg', quantity: 1, sources: ['bread-flour-bag'] },
  ])
  const newRows = weekIngredients(meals, [soup, bread], new Set(['bread-flour', 'bread-flour-bag']))
  expect(newRows).toEqual([{ title: 'Flour', unit: 'g', quantity: 300, sources: ['soup-flour'] }])
})
