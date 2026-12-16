import { moveToTrash } from '../../db/trash'
import { useState } from 'react'
import { Link } from 'react-router'
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { Dialog } from '../../components/Dialog'
import { usePlanner } from '../../app/planner'
import type { Meal } from '../../db/living'
import { dayKey, formatDate, offsetDay, weekOf } from '../../lib/date'
import { copyDays, makeMeal, mealSlotKey, normalize } from './domain'
import { shift } from '../modules'
import { MealIngredients } from './MealIngredients'
const defaults = ['Breakfast', 'Lunch', 'Dinner', 'Snack']
export function Meals({ selected, embedded = false }: { selected: Date; embedded?: boolean }) {
  const { state, write, error, setError } = usePlanner()
  const [day, go] = useState(selected),
    [meal, edit] = useState<Meal>(),
    [copy, choose] = useState<string[]>([]),
    [target, setTarget] = useState(''),
    [copyStatus, setCopyStatus] = useState<'idle' | 'saving' | 'saved'>('idle')
  const days = weekOf(day, { Monday: 1, Sunday: 0, Saturday: 6 }[state.settings.weekStart])
  const keys = days.map(dayKey),
    week = state.meals.filter((m) => keys.includes(m.date)),
    slots = [...new Set([...defaults, ...state.meals.map((m) => m.slot)])]
  const exists = state.meals.some((m) => m.id === meal?.id)
  function close() {
    edit(undefined)
    setError('')
  }
  function upsert(m: Meal) {
    return write((s) => {
      const at = s.meals.findIndex((x) => x.id === m.id)
      if (at < 0) s.meals.push(m)
      else s.meals[at] = m
    })
  }
  async function save(m: Meal) {
    if (await upsert(m)) close()
  }
  function drop(id: string, date: string, slot?: string) {
    const m = week.find((x) => x.id === id)
    if (m && (m.date !== date || (slot !== undefined && normalize(m.slot) !== normalize(slot)))) {
      void upsert({ ...m, date, slot: slot ?? m.slot })
    }
  }
  async function duplicate(source: string[], delta: number, stay = false) {
    if (copyStatus === 'saving') return
    setCopyStatus('idle')
    const rows = state.meals.filter((m) => source.includes(m.date))
    if (!rows.length) {
      setError('There are no meals to copy for those days.')
      return
    }
    const occupied = new Set(state.meals.map((m) => mealSlotKey(m.date, m.slot)))
    if (
      rows.some((m) => occupied.has(mealSlotKey(shift(m.date, delta), m.slot))) &&
      !confirm('Replace meals in occupied destination slots? Cancel leaves this plan unchanged.')
    )
      return
    setCopyStatus('saving')
    const ok = await write((s) => copyDays(s, source, delta, true))
    setCopyStatus(ok ? 'saved' : 'idle')
    if (ok) {
      choose([])
      setTarget('')
      if (!stay) go(offsetDay(day, delta))
    }
  }
  function move(days: number) {
    setCopyStatus('idle')
    go(offsetDay(day, days))
    choose([])
  }
  const short = (d: Date) => formatDate(d, { month: 'short', day: 'numeric' })
  return (
    <section className={'meal-planner ' + (embedded ? 'surface panel' : '')}>
      <div className="flow">
        {embedded ? <h2 className="grow">Meals this week</h2> : <h1 className="grow">Meals</h1>}
        <Link className="button" to="/recipes">
          Recipe library
        </Link>
        <button className="button dark" onClick={() => edit(makeMeal(dayKey(day), ''))}>
          <Plus />
          Add meal
        </button>
      </div>
      <div className="flow week-tools">
        <button className="icon-button" aria-label="Previous week" disabled={copyStatus === 'saving'} onClick={() => move(-7)}>
          <ChevronLeft />
        </button>
        <strong>
          {short(days[0]!)} – {short(days[6]!)}, {days[6]!.getFullYear()}
        </strong>
        <button className="icon-button" aria-label="Next week" disabled={copyStatus === 'saving'} onClick={() => move(7)}>
          <ChevronRight />
        </button>
        <button
          className="text-button"
          disabled={copyStatus === 'saving'}
          onClick={() => {
            setCopyStatus('idle')
            go(new Date())
            choose([])
            requestAnimationFrame(() =>
              document
                .querySelector('.meal-day[data-current=true]')
                ?.scrollIntoView({ block: 'nearest', inline: 'center' }),
            )
          }}
        >
          Today
        </button>
        <button
          className="button"
          disabled={copyStatus === 'saving'}
          onClick={() => {
            setCopyStatus('idle')
            go(new Date())
            choose([])
          }}
        >
          Current week
        </button>
        <button
          className="button"
          disabled={copyStatus === 'saving'}
          onClick={() =>
            duplicate(
              keys.map((k) => shift(k, -7)),
              7,
              true,
            )
          }
        >
          Copy last week
        </button>
        <button
          className="text-button danger"
          disabled={!week.length || copyStatus === 'saving'}
          onClick={() => {
            if (confirm('Clear all meals in this week?'))
              void write((s) => {
                s.meals = s.meals.filter((m) => !keys.includes(m.date))
              })
          }}
        >
          Clear week
        </button>
      </div>
      <div role="status" className={copyStatus === 'idle' ? 'sr-only' : undefined}>
        {copyStatus === 'saving' ? 'Copying meals…' : copyStatus === 'saved' ? 'Meals copied and saved.' : ''}
      </div>
      {!!copy.length && (
        <div className="flow">
          <label>
            Copy starting on
            <input type="date" value={target} onChange={(e) => setTarget(e.target.value)} />
          </label>
          <button
            className="button"
            disabled={copyStatus === 'saving' || !target || target === copy[0]}
            onClick={() => duplicate(copy, (Date.parse(target) - Date.parse(copy[0]!)) / 86400000)}
          >
            Copy selected days
          </button>
        </div>
      )}
      <div className="meal-grid">
        {days.map((d) => {
          const date = dayKey(d),
            rows = week.filter((m) => m.date === date)
          const groupedSlots = new Map<string, string>()
          for (const slot of [...defaults, ...rows.map((m) => m.slot)]) {
            const key = normalize(slot)
            if (!groupedSlots.has(key)) groupedSlots.set(key, slot)
          }
          return (
            <article
              className="meal-day"
              key={date}
              data-current={date === dayKey(new Date())}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault()
                drop(e.dataTransfer.getData('application/x-meal'), date)
              }}
            >
              <label className="choice">
                <input
                  type="checkbox"
                  aria-label={'Select ' + date}
                  checked={copy.includes(date)}
                  disabled={copyStatus === 'saving'}
                  onChange={() =>
                    choose(keys.filter((k) => (k === date ? !copy.includes(k) : copy.includes(k))))
                  }
                />
                {formatDate(d, { weekday: 'short', day: 'numeric' })}
              </label>
              {[...groupedSlots.values()].map((slot) => {
                const dishes = rows.filter((m) => normalize(m.slot) === normalize(slot))
                return (
                  <div
                    className="meal-slot-stack"
                    key={normalize(slot)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault()
                      e.stopPropagation()
                      drop(e.dataTransfer.getData('application/x-meal'), date, slot)
                    }}
                  >
                    {dishes.map((m) => (
                      <button
                        className="slot filled"
                        key={m.id}
                        draggable
                        onDragStart={(e) => e.dataTransfer.setData('application/x-meal', m.id)}
                        onClick={() => edit(m)}
                      >
                        <small>{slot}</small>
                        {m.title}
                        {m.servings && <small>Serves {m.servings}</small>}
                        {m.notes && <small>{m.notes}</small>}
                      </button>
                    ))}
                    <button
                      className="slot"
                      onClick={() => edit(makeMeal(date, slot))}
                    >
                      <small>{slot}</small>
                      <span>{dishes.length ? '+ Dish' : 'Tap to plan'}</span>
                      <span className="sr-only">{' on ' + date}</span>
                    </button>
                  </div>
                )
              })}
              <button className="text-button" onClick={() => edit(makeMeal(date, ''))}>
                + Meal
              </button>
            </article>
          )
        })}
      </div>
      <small>Check days to copy them. Open a meal to move it by date or change its slot.</small>
      <MealIngredients key={keys[0]} meals={week} days={keys} />
      {meal && (
        <Dialog title={exists ? 'Edit meal' : 'Plan meal'} onDismiss={close}>
          <form
            className="editor"
            onSubmit={(e) => {
              e.preventDefault()
              void save(meal)
            }}
          >
            <label>
              Meal date
              <input
                type="date"
                required
                value={meal.date}
                onChange={(e) => edit({ ...meal, date: e.target.value })}
              />
            </label>
            <label>
              Meal slot
              <input
                required
                list="slots"
                maxLength={160}
                placeholder="Breakfast or custom"
                value={meal.slot}
                onChange={(e) => edit({ ...meal, slot: e.target.value })}
              />
            </label>
            <datalist id="slots">
              {slots.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </datalist>
            <label>
              Recipe
              <select
                value={meal.recipeId ?? ''}
                onChange={(e) => {
                  const r = state.recipes.find((r) => r.id === e.target.value)
                  edit({
                    ...meal,
                    recipeId: r?.id,
                    title: r?.title ?? meal.title,
                    servings: r?.servings ?? meal.servings,
                  })
                }}
              >
                <option value="">No recipe</option>
                {state.recipes.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.title}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Servings
              <input
                type="number"
                min={1}
                max={10000}
                value={meal.servings ?? ''}
                onChange={(e) =>
                  edit({
                    ...meal,
                    servings: Number(e.target.value) || undefined,
                  })
                }
              />
            </label>
            <label className="wide">
              Meal name
              <input
                required
                maxLength={160}
                value={meal.title}
                onChange={(e) => edit({ ...meal, title: e.target.value })}
              />
            </label>
            <label className="wide">
              Meal notes
              <textarea
                maxLength={10000}
                value={meal.notes}
                onChange={(e) => edit({ ...meal, notes: e.target.value })}
              />
            </label>
            {exists && (
              <button
                type="button"
                className="text-button danger"
                onClick={async () => {
                  if (
                    confirm('Move this meal to Trash?') &&
                    (await write(s => moveToTrash(s,{kind:'meal',id:meal.id},crypto.randomUUID())))
                  )
                    close()
                }}
              >
                Delete meal
              </button>
            )}
            <button className="button dark">Save meal</button>
            {error && <p role="alert">{error}</p>}
          </form>
        </Dialog>
      )}
    </section>
  )
}
