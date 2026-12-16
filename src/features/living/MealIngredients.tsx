import mealBowl from '../../art/meal-bowl.svg'
import { useState } from 'react'
import { ShoppingBasket } from 'lucide-react'
import { usePlanner } from '../../app/planner'
import { Dialog } from '../../components/Dialog'
import { makeItem } from './domain'
import { weekIngredients } from './week-ingredients'
import type { Meal } from '../../db/living'

export function MealIngredients({ meals, days }: { meals: Meal[]; days: string[] }) {
  const { state, write, error, setError } = usePlanner()
  const [open, setOpen] = useState(false)
  const [selected, setSelected] = useState('')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState('')
  const all = weekIngredients(meals, state.recipes)
  const lists = state.lists.filter((list) => !list.archived)
  const list = lists.find((entry) => entry.id === selected)
  const existing = new Set(state.items.filter((item) => item.listId === selected).flatMap((item) => item.sources))
  const rows = list ? weekIngredients(meals, state.recipes, existing) : []
  const included = all.reduce((sum, row) => sum + row.sources.length, 0)
  const available = rows.reduce((sum, row) => sum + row.sources.length, 0)
  const overLimit = rows.some((row) => row.quantity > 1e9)
  function close() {
    if (busy) return
    setOpen(false)
    setError('')
  }
  async function transfer() {
    if (!list || !rows.length || busy || overLimit) return
    setBusy(true)
    const ok = await write((draft) => {
      if (!draft.lists.some((entry) => entry.id === list.id && !entry.archived))
        throw Error('That grocery list is unavailable. Choose another list.')
      const sources = new Set(draft.items.filter((item) => item.listId === list.id).flatMap((item) => item.sources))
      const current = weekIngredients(draft.meals.filter((meal) => days.includes(meal.date)), draft.recipes, sources)
      if (JSON.stringify(current) !== JSON.stringify(rows))
        throw Error('The ingredients changed. Review the updated preview and try again.')
      for (const row of current) draft.items.push({ ...makeItem(list.id), ...row })
    })
    setBusy(false)
    if (ok) {
      setDone('Ingredients saved to ' + list.title + '.')
      setOpen(false)
    }
  }
  return (
    <section className="surface panel" aria-label="Weekly ingredients">
      <div className="flow">
        <h2 className="grow">Ingredients this week</h2>
        <button
          className="button"
          disabled={!all.length || !lists.length}
          onClick={() => {
            setError('')
            setDone('')
            setSelected(lists[0]?.id ?? '')
            setOpen(true)
          }}
        >
          <ShoppingBasket aria-hidden />
          Ingredients to groceries
        </button>
      </div>
      {all.length ? (
        <ul>
          {all.map((row) => <li key={JSON.stringify([row.title, row.unit])}>{row.title} · {row.quantity} {row.unit}</li>)}
        </ul>
      ) : (
        <div className="flow">
          <img src={mealBowl} alt="" width={72} height={57} decoding="async" />
          <p>Link recipes to your meals to see ingredients for the selected week.</p>
        </div>
      )}
      {!!all.length && !lists.length && <p>Create an active grocery list before sending ingredients.</p>}
      <div role="status" className={done ? '' : 'sr-only'}>{done}</div>
      {open && (
        <Dialog title="Send weekly ingredients" onDismiss={close}>
          <div className="editor">
            <label className="wide">
              Grocery list
              <select value={selected} disabled={busy} onChange={(e) => setSelected(e.target.value)}>
                {lists.map((entry) => <option key={entry.id} value={entry.id}>{entry.title} · {entry.date}</option>)}
              </select>
            </label>
            <div className="wide">
              {rows.length ? (
                <ul aria-label="Ingredients to add">
                  {rows.map((row) => <li key={JSON.stringify([row.title, row.unit])}>{row.title} · {row.quantity} {row.unit}</li>)}
                </ul>
              ) : <p>No new ingredients for this list.</p>}
              {available < included && <p>Recipe ingredients already on this list are skipped. Use a fresh list to shop for a different week.</p>}
              {overLimit && <p>At least one quantity exceeds the grocery list limit. Review the planned servings.</p>}
            </div>
            <button className="button" onClick={close} disabled={busy}>Cancel</button>
            <button className="button dark" onClick={() => void transfer()} disabled={!rows.length || overLimit || busy}>
              {busy ? 'Saving ingredients…' : 'Add ingredients'}
            </button>
            {error && <p className="wide" role="alert">{error}</p>}
          </div>
        </Dialog>
      )}
    </section>
  )
}
