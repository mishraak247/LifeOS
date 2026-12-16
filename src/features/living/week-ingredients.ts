import type { Meal, Recipe } from '../../db/living'
import { normalize, scaled } from './domain'

export type WeekIngredient = { title: string; quantity: number; unit: string; sources: string[] }

// Aggregate all planned servings first. An exact, case-sensitive trimmed unit is
// deliberate: g and kg (or t and T) must not be added without a conversion.
export function weekIngredients(meals: Meal[], recipes: Recipe[], exclude: ReadonlySet<string> = new Set()) {
  const servings = new Map<string, number>()
  const recipesById = new Map(recipes.map((recipe) => [recipe.id, recipe]))
  for (const meal of meals) {
    const recipeId = meal.recipeId
    if (recipeId) {
      const recipe = recipesById.get(recipeId)
      if (recipe) servings.set(recipeId, (servings.get(recipeId) ?? 0) + (meal.servings ?? recipe.servings))
    }
  }
  const rows = new Map<string, WeekIngredient>()
  for (const recipe of recipes) {
    const portions = servings.get(recipe.id)
    if (!portions) continue
    for (const ingredient of recipe.ingredients) {
      if (exclude.has(ingredient.id)) continue
      const unit = ingredient.unit.trim()
      const key = JSON.stringify([normalize(ingredient.title), unit])
      const amount = scaled(ingredient.quantity, portions, recipe.servings)
      const prior = rows.get(key)
      if (prior) {
        prior.quantity = Number((prior.quantity + amount).toPrecision(12))
        prior.sources.push(ingredient.id)
      } else rows.set(key, { title: ingredient.title, quantity: amount, unit, sources: [ingredient.id] })
    }
  }
  return [...rows.values()].sort((a, b) => a.title.localeCompare(b.title) || a.unit.localeCompare(b.unit))
}
