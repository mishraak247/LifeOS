import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { BookOpen, Star, Copy, Plus, Trash2 } from 'lucide-react'
import { usePlanner } from '../../app/planner'
import { Dialog } from '../../components/Dialog'
import type { Recipe, Asset } from '../../db/living'
import { Photo, Upload } from './Photo'
import { makeRecipe, addRecipe, scaled, unlinkIngredients } from './domain'
function RecipeForm({ initial, close }: { initial: Recipe; close: () => void }) {
  const { write, error } = usePlanner(),
    [r, set] = useState(initial),
    [asset, attach] = useState<Asset>(),
    [busy, wait] = useState(false)
  function patch(changes: Partial<Recipe>) {
    set({ ...r, ...changes })
  }
  return (
    <Dialog title="Recipe" onDismiss={close}>
      <form
        className="editor"
        onSubmit={async (e) => {
          e.preventDefault()
          if (
            await write((s) => {
              unlinkIngredients(
                s,
                initial.ingredients.filter((x) => !r.ingredients.some((i) => i.id === x.id)).map((x) => x.id),
              )
              s.recipes = s.recipes.filter((x) => x.id !== r.id)
              s.recipes.push(r)
              if (asset && asset.id === r.photo) s.assets.push(asset)
            })
          )
            close()
        }}
      >
        <label className="wide">
          Recipe name
          <input
            value={r.title}
            required
            maxLength={160}
            onChange={(e) => patch({ title: e.target.value })}
          />
        </label>
        <label className="wide">
          Description
          <textarea value={r.notes} maxLength={10000} onChange={(e) => patch({ notes: e.target.value })} />
        </label>
        <label>
          Category
          <input
            value={r.category}
            required
            maxLength={160}
            onChange={(e) => patch({ category: e.target.value })}
          />
        </label>
        <label>
          Servings
          <input
            type="number"
            required
            min="1"
            max="10000"
            value={r.servings}
            onChange={(e) => patch({ servings: Number(e.target.value) })}
          />
        </label>
        <label>
          Prep minutes
          <input
            type="number"
            required
            min="0"
            value={r.prep}
            onChange={(e) => patch({ prep: Number(e.target.value) })}
          />
        </label>
        <label>
          Cook minutes
          <input
            type="number"
            required
            min="0"
            value={r.cook}
            onChange={(e) => patch({ cook: Number(e.target.value) })}
          />
        </label>
        <div className="wide">
          <h3>Ingredients</h3>
          {r.ingredients.map((x, index) => {
            const field = (name: 'title' | 'unit' | 'quantity') => ({
              value: x[name],
              onChange: (e: { target: { value: string } }) =>
                patch({
                  ingredients: r.ingredients.map((i) =>
                    i === x
                      ? {
                          ...i,
                          [name]: name === 'quantity' ? Number(e.target.value) : e.target.value,
                        }
                      : i,
                  ),
                }),
            })
            return (
              <div className="ingredient" key={x.id}>
                <input
                  required
                  maxLength={160}
                  aria-label={'Ingredient ' + (index + 1)}
                  placeholder="Ingredient"
                  {...field('title')}
                />
                <input
                  aria-label={'Amount ' + (index + 1)}
                  type="number"
                  required
                  min="0"
                  step="any"
                  {...field('quantity')}
                />
                <input
                  maxLength={40}
                  aria-label={'Unit ' + (index + 1)}
                  placeholder="Unit"
                  {...field('unit')}
                />
                <button
                  type="button"
                  className="icon-button"
                  aria-label={'Remove ingredient ' + (index + 1)}
                  onClick={() => {
                    if (confirm('Remove ingredient from recipe?'))
                      patch({
                        ingredients: r.ingredients.filter((i) => i !== x),
                      })
                  }}
                >
                  <Trash2 />
                </button>
              </div>
            )
          })}
          <button
            type="button"
            className="text-button"
            onClick={() =>
              patch({
                ingredients: [
                  ...r.ingredients,
                  { id: crypto.randomUUID(), title: '', quantity: 1, unit: '' },
                ],
              })
            }
          >
            Add ingredient
          </button>
        </div>
        <label className="wide">
          Instructions
          <textarea
            value={r.instructions}
            rows={4}
            maxLength={10000}
            onChange={(e) => patch({ instructions: e.target.value })}
          />
        </label>
        <label className="wide">
          Tags
          <input value={r.tags} maxLength={10000} onChange={(e) => patch({ tags: e.target.value })} />
        </label>
        <Upload
          busy={wait}
          onPhoto={(a) => {
            attach(a)
            patch({ photo: a.id })
          }}
        />
        {r.photo && (
          <button type="button" className="text-button" onClick={() => patch({ photo: '' })}>
            Remove photo
          </button>
        )}
        <button disabled={busy} className="wide button dark">
          Save recipe
        </button>
        {error && <p role="alert">{error}</p>}
      </form>
    </Dialog>
  )
}
function RecipeCard({ r, edit }: { r: Recipe; edit: () => void }) {
  const { state, write } = usePlanner(),
    [servings, scale] = useState(r.servings),
    [list, pick] = useState('')
  const lists = state.lists.filter((l) => !l.archived),
    selected = list || lists[0]?.id
  const used = new Set(state.items.filter((i) => i.listId === selected).flatMap((i) => i.sources))
  const count = r.ingredients.filter((x) => !used.has(x.id)).length
  return (
    <article className="surface panel recipe">
      {r.photo && <Photo id={r.photo} alt={r.title} />}
      <div className="flow">
        <small className="grow">
          {r.category} · {r.prep} min prep · {r.cook} min cook
        </small>
        <button
          aria-label={'Favorite ' + r.title}
          className="icon-button"
          aria-pressed={r.favorite}
          onClick={() =>
            void write((s) => {
              s.recipes.find((x) => x.id === r.id)!.favorite = !r.favorite
            })
          }
        >
          <Star fill={r.favorite ? 'currentColor' : 'none'} />
        </button>
      </div>
      <h2>{r.title}</h2>
      <small>{r.tags}</small>
      <p>{r.notes}</p>
      <label className="flow">
        Servings
        <input
          type="number"
          min="1"
          max="10000"
          value={servings || ''}
          onChange={(e) => scale(Number(e.target.value))}
        />
      </label>
      {r.ingredients.map((x) => (
        <div className="shop-row" key={x.id}>
          <span className="grow">{x.title}</span>
          <strong>
            {scaled(x.quantity, servings, r.servings)} {x.unit}
          </strong>
        </div>
      ))}
      {r.instructions && (
        <details>
          <summary>Method</summary>
          <p>{r.instructions}</p>
        </details>
      )}
      {!!r.ingredients.length &&
        (lists.length ? (
          <div className="flow">
            <select aria-label="Destination list" value={selected} onChange={(e) => pick(e.target.value)}>
              {lists.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.title} · {l.date}
                </option>
              ))}
            </select>
            <button
              className="button dark"
              disabled={!count || servings <= 0 || !Number.isInteger(servings) || servings > 10000}
              onClick={() => void write((s) => addRecipe(s, selected!, r, servings))}
            >
              {count ? 'Add ingredients' : 'On list'}
            </button>
            <Link className="text-button" to={'/groceries?list=' + selected}>
              View list
            </Link>
          </div>
        ) : (
          <Link className="text-button" to="/groceries">
            Create a shopping list
          </Link>
        ))}
      <div className="flow">
        <button className="button" onClick={edit}>
          Edit recipe
        </button>
        <button
          className="icon-button"
          aria-label="Duplicate recipe"
          onClick={() =>
            void write((s) => {
              s.recipes.push({
                ...r,
                id: crypto.randomUUID(),
                title: r.title.slice(0, 153) + ' (copy)',
                ingredients: r.ingredients.map((i) => ({
                  ...i,
                  id: crypto.randomUUID(),
                })),
              })
            })
          }
        >
          <Copy />
        </button>
        <button
          className="icon-button"
          aria-label="Delete recipe"
          onClick={() => {
            if (confirm('Delete recipe? Meals and groceries will keep their names and amounts.'))
              void write((s) => {
                unlinkIngredients(
                  s,
                  r.ingredients.map((x) => x.id),
                )
                s.recipes = s.recipes.filter((x) => x.id !== r.id)
                for (const m of s.meals) if (m.recipeId === r.id) delete m.recipeId
              })
          }}
        >
          <Trash2 />
        </button>
      </div>
    </article>
  )
}
export function Recipes() {
  const { state } = usePlanner(),
    [params] = useSearchParams(),
    [editor, edit] = useState<Recipe>(),
    [query, search] = useState(params.get('q') ?? ''),
    [category, choose] = useState(''),
    [star, filter] = useState(false)
  const recipes = state.recipes.filter(
    (r) =>
      (!category || category === r.category) &&
      (!star || r.favorite) &&
      [r.title, r.category, r.tags, r.notes, ...r.ingredients.map((i) => i.title)]
        .join(' ')
        .toLowerCase()
        .includes(query.toLowerCase()),
  )
  return (
    <>
      <div className="page-title">
        <h1>Recipes</h1>
        <button className="button dark" onClick={() => edit(makeRecipe())}>
          <Plus />
          New recipe
        </button>
      </div>
      <div className="flow filters">
        <input
          type="search"
          aria-label="Search recipes"
          placeholder="Find a recipe or ingredient"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
        <select aria-label="Recipe category" value={category} onChange={(e) => choose(e.target.value)}>
          <option value="">All categories</option>
          {[...new Set(state.recipes.map((r) => r.category))].map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <label className="choice">
          <input type="checkbox" checked={star} onChange={() => filter(!star)} />
          Favorites
        </label>
      </div>
      <div className="tiles">
        {recipes.map((r) => (
          <RecipeCard key={r.id + r.servings} r={r} edit={() => edit(r)} />
        ))}
      </div>
      {!recipes.length && (
        <div className="surface empty">
          <BookOpen />
          <p>
            {state.recipes.length
              ? 'No matching recipes.'
              : 'Save a favorite recipe to plan meals and build shopping lists.'}
          </p>
        </div>
      )}
      {editor && <RecipeForm initial={editor} close={() => edit(undefined)} />}
    </>
  )
}
