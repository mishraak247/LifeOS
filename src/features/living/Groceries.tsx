import { moveToTrash, restoreTrash } from '../../db/trash'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { ShoppingBasket, Plus, Copy, Archive, Trash2, Pencil } from 'lucide-react'
import { usePlanner } from '../../app/planner'
import { Dialog } from '../../components/Dialog'
import { dayKey, formatDate, parseDay } from '../../lib/date'
import type { ShoppingList, Item } from '../../db/living'
import { makeItem, makeList, addProducts } from './domain'
import { Meals } from './Meals'
function ratio(rows: Item[]) {
  return rows.filter((i) => i.bought).length + '/' + rows.length
}
function ListEditor({ list, close }: { list: ShoppingList; close: () => void }) {
  const { write, error } = usePlanner(),
    [value, set] = useState(list)
  return (
    <Dialog title="Shopping list" onDismiss={close}>
      <form
        className="editor"
        onSubmit={async (e) => {
          e.preventDefault()
          if (
            await write((s) => {
              s.lists = s.lists.filter((l) => l.id !== list.id)
              s.lists.push(value)
            })
          )
            close()
        }}
      >
        <label>
          List name
          <input
            required
            maxLength={160}
            value={value.title}
            onChange={(e) => set({ ...value, title: e.target.value })}
          />
        </label>
        <label>
          Shopping date
          <input
            type="date"
            required
            value={value.date}
            onChange={(e) => set({ ...value, date: e.target.value })}
          />
        </label>
        <label className="wide">
          Description
          <textarea
            maxLength={10000}
            value={value.notes}
            onChange={(e) => set({ ...value, notes: e.target.value })}
          />
        </label>
        <button className="button dark wide">Save list</button>
        {error && <p role="alert">{error}</p>}
      </form>
    </Dialog>
  )
}
function ItemEditor({ item, close }: { item: Item; close: () => void }) {
  const { state, write, error } = usePlanner(),
    [v, set] = useState(item)
  return (
    <Dialog title="Shopping item" onDismiss={close}>
      <form
        className="editor"
        onSubmit={async (e) => {
          e.preventDefault()
          if (
            await write((s) => {
              Object.assign(
                s.items.find((i) => i.id === item.id)!,
                v,
              )
            })
          )
            close()
        }}
      >
        <label className="wide">
          Item name
          <input
            required
            maxLength={160}
            value={v.title}
            onChange={(e) => set({ ...v, title: e.target.value })}
          />
        </label>
        <label>
          Quantity
          <input
            type="number"
            min="0"
            step="any"
            required
            value={v.quantity}
            onChange={(e) => set({ ...v, quantity: Number(e.target.value) })}
          />
        </label>
        <label>
          Unit
          <input maxLength={40} value={v.unit} onChange={(e) => set({ ...v, unit: e.target.value })} />
        </label>
        <label>
          Category
          <input
            required
            maxLength={160}
            list="categories"
            value={v.category}
            onChange={(e) => set({ ...v, category: e.target.value })}
          />
        </label>
        <label>
          Estimated price
          <input
            inputMode="decimal"
            placeholder="0.00"
            pattern="[0-9]{1,10}([.][0-9]{1,2})?"
            value={v.price}
            onChange={(e) => set({ ...v, price: e.target.value })}
          />
        </label>
        <label className="wide">
          Product
          <select
            disabled={v.stocked}
            value={v.productId ?? ''}
            onChange={(e) => set({ ...v, productId: e.target.value || undefined })}
          >
            <option value="">None</option>
            {state.products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </select>
        </label>
        <label className="wide">
          Notes
          <textarea
            maxLength={10000}
            value={v.notes}
            onChange={(e) => set({ ...v, notes: e.target.value })}
          />
        </label>
        <button className="button dark wide">Save item</button>
        {error && <p role="alert">{error}</p>}
      </form>
    </Dialog>
  )
}
function Cart({ list, rows, autoFocus = false }: { list: ShoppingList; rows: Item[]; autoFocus?: boolean }) {
  const { state, write } = usePlanner(),
    [filter, setFilter] = useState(''),
    [category, choose] = useState(''),
    [hide, toggle] = useState(false),
    [editing, edit] = useState<Item>(),
    [deleted, restore] = useState<{ id: string; title: string }>(),
    [limit, show] = useState(100)
  const categories = Array.from(
    new Set([
      'Produce',
      'Dairy',
      'Grains',
      'Pantry',
      'Household',
      'Personal care',
      ...rows.map((i) => i.category),
    ]),
  )
  const visible = rows
    .filter(
      (i) =>
        (!hide || !i.bought) &&
        (!category || i.category === category) &&
        [i.title, i.category, i.notes].join(' ').toLowerCase().includes(filter.toLowerCase()),
    )
    .sort((a, b) => Number(a.bought) - Number(b.bought) || a.title.localeCompare(b.title))
  const pending = state.products.filter((p) => p.buy && !rows.some((i) => i.productId === p.id))
  function purchase(i: Item) {
    const product = state.products.find((p) => p.id === i.productId)
    const stock =
      product &&
      !i.bought &&
      !i.stocked &&
      Number.isSafeInteger(i.quantity) &&
      window.confirm(
        'Add ' +
          i.quantity +
          ' to ' +
          product.title +
          ' inventory and clear To buy? Cancel records the purchase only.',
      )
    void write((d) => {
      const row = d.items.find((x) => x.id === i.id)!
      row.bought = !i.bought
      if (stock) {
        const p = d.products.find((p) => p.id === i.productId)!
        p.quantity += i.quantity
        p.buy = false
        row.stocked = true
      }
    })
  }
  return (
    <>
      <form
        className="fast"
        onSubmit={async (e) => {
          e.preventDefault()
          const form = e.currentTarget,
            data = new FormData(form)
          const item = {
            ...makeItem(list.id),
            title: String(data.get('title')),
            quantity: Number(data.get('quantity')),
            unit: String(data.get('unit')),
            category: String(data.get('category')) || 'Pantry',
          }
          if (
            await write((s) => {
              s.items.push(item)
            })
          ) {
            form.reset()
            form.querySelector('input')?.focus()
            setFilter('')
            choose('')
          }
        }}
      >
        <input name="title" aria-label="Add item" autoFocus={autoFocus} required maxLength={160} placeholder="Add an item" />
        <input
          name="quantity"
          aria-label="Quantity"
          type="number"
          required
          min="0"
          step="any"
          defaultValue={1}
        />
        <input name="unit" aria-label="Unit" maxLength={40} placeholder="Unit" />
        <input
          name="category"
          aria-label="Category"
          list="categories"
          maxLength={160}
          placeholder="Category"
        />
        <datalist id="categories">
          {categories.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </datalist>
        <button className="button dark">Add</button>
      </form>
      <div className="flow">
        {!!state.products.some((p) => p.buy) && (
          <button
            className="button"
            disabled={!pending.length}
            onClick={() => void write((s) => addProducts(s, list.id))}
          >
            Add flagged products ({pending.length})
          </button>
        )}
        <Link className="text-button" to="/products">
          Products
        </Link>
        <Link className="text-button" to="/recipes">
          Recipes
        </Link>
      </div>
      {!!rows.length && (
        <div className="flow filters">
          <input
            type="search"
            aria-label="Search items"
            placeholder="Search items"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          />
          <select aria-label="Filter category" value={category} onChange={(e) => choose(e.target.value)}>
            <option value="">All categories</option>
            {categories.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          <label className="choice">
            <input type="checkbox" checked={hide} onChange={() => toggle(!hide)} />
            Hide purchased
          </label>
        </div>
      )}
      {!visible.length && (
        <p className="quiet">
          {rows.length ? 'No matching items.' : 'Add an item above or bring in your recipe ingredients.'}
        </p>
      )}
      {visible.slice(0, limit).map((i) => (
        <div className="shop-row" key={i.id}>
          <input type="checkbox" aria-label={i.title} checked={i.bought} onChange={() => purchase(i)} />
          <button className="shop-name" onClick={() => edit(i)}>
            <strong className={i.bought ? 'strike' : ''}>{i.title}</strong>
            <small>
              {i.category}
              {i.price && ' · Est. ' + i.price}
              {i.notes && ' · ' + i.notes}
              {i.stocked ? ' · Stock updated' : i.productId ? ' · Linked product' : ''}
              {state.recipes
                .filter((r) => r.ingredients.some((x) => i.sources.includes(x.id)))
                .map((r) => ' · ' + r.title)}
            </small>
          </button>
          <span>
            {i.quantity} {i.unit}
          </span>
          <button
            aria-label={'Delete ' + i.title}
            className="icon-button"
            onClick={async () => {
              const key = crypto.randomUUID()
              if (confirm('Move this item to Trash for 30 days? Inventory will stay unchanged.') &&
                await write(s => moveToTrash(s, { kind: 'grocery-item', id: i.id }, key)))
                restore({ id: key, title: i.title })
            }}
          >
            <Trash2 />
          </button>
        </div>
      ))}
      {limit < visible.length && (
        <button className="button" onClick={() => show(limit + 100)}>
          Show more
        </button>
      )}
      {deleted && (
        <button
          className="button"
          onClick={async () => {
            if (
              await write(s => restoreTrash(s, deleted.id))
            )
              restore(undefined)
          }}
        >
          Undo removal of {deleted.title}
        </button>
      )}
      {editing && <ItemEditor item={editing} close={() => edit(undefined)} />}
    </>
  )
}
export function Groceries({ selected }: { selected: Date }) {
  const { state, write } = usePlanner(),
    [params] = useSearchParams(),
    [id, pick] = useState(params.get('list')),
    [query, search] = useState(''),
    [archive, filter] = useState(!!state.lists.find((l) => l.id === id)?.archived),
    [editor, open] = useState<ShoppingList>(),
    [removed, undo] = useState<{ id: string; list: ShoppingList }>()
  const lists = state.lists
    .filter(
      (l) =>
        l.archived === archive &&
        [l.title, l.date, l.notes].join(' ').toLowerCase().includes(query.toLowerCase()),
    )
    .sort((a, b) => b.date.localeCompare(a.date))
  const list = lists.find((l) => l.id === id) ?? lists[0]
  const groups = new Map<string, Item[]>()
  for (const i of state.items) {
    if (!groups.has(i.listId)) groups.set(i.listId, [])
    groups.get(i.listId)!.push(i)
  }
  const rows = groups.get(list?.id ?? '') ?? [],
    percent = rows.length ? Math.round((100 * rows.filter((i) => i.bought).length) / rows.length) : 0
  function select(key: string) {
    pick(key)
    filter(false)
    search('')
  }
  return (
    <>
      <div className="page-title">
        <h1>Groceries</h1>
        <button
          className="button dark"
          autoFocus={params.get('quick') === 'grocery' && !list}
          onClick={() => {
            const l = makeList(dayKey(selected))
            select(l.id)
            open(l)
          }}
        >
          <Plus />
          New list
        </button>
      </div>
      {removed && (
        <button
          className="button"
          onClick={async () => {
            if (
              await write(s => restoreTrash(s, removed.id))
            ) {
              select(removed.list.id)
              filter(removed.list.archived)
              undo(undefined)
            }
          }}
        >
          Undo list deletion
        </button>
      )}
      <div className="split">
        <aside className="surface panel">
          <div className="line">
            <h2>Lists</h2>
            <label className="choice">
              <input type="checkbox" checked={archive} onChange={() => filter(!archive)} />
              Archived
            </label>
          </div>
          <input
            type="search"
            aria-label="Search lists"
            placeholder="Search lists"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
          {lists.map((l) => (
            <button className="index-row" key={l.id} aria-pressed={l === list} onClick={() => pick(l.id)}>
              <span>
                {l.title}
                <small>{l.date}</small>
              </span>
              {ratio(groups.get(l.id) ?? [])}
            </button>
          ))}
        </aside>
        {list ? (
          <section className="surface panel">
            <div className="flow">
              <div className="grow">
                <small>
                  {formatDate(parseDay(list.date)!, {
                    weekday: 'long',
                    month: 'short',
                    day: 'numeric',
                  })}
                </small>
                <h2>{list.title}</h2>
              </div>
              <strong className="purchase-summary">
                {ratio(rows)} purchased · {percent}%
              </strong>
              <button className="icon-button" aria-label="Edit list" onClick={() => open(list)}>
                <Pencil />
              </button>
              <button
                className="icon-button"
                aria-label="Duplicate list"
                onClick={async () => {
                  const l = {
                    ...list,
                    id: crypto.randomUUID(),
                    archived: false,
                    title: list.title.slice(0, 153) + ' (copy)',
                  }
                  if (
                    await write((s) => {
                      s.lists.push(l)
                      s.items.push(
                        ...rows.map((i) => ({
                          ...i,
                          listId: l.id,
                          id: crypto.randomUUID(),
                          bought: false,
                          stocked: false,
                        })),
                      )
                    })
                  )
                    select(l.id)
                }}
              >
                <Copy />
              </button>
              <button
                className="icon-button"
                aria-label={archive ? 'Restore list' : 'Archive list'}
                onClick={() =>
                  void write((s) => {
                    s.lists.find((l) => l.id === list.id)!.archived = !archive
                  })
                }
              >
                <Archive />
              </button>
              <button
                className="icon-button"
                aria-label="Delete list"
                onClick={async () => {
                  const key = crypto.randomUUID()
                  if (confirm('Move this list and its items to Trash for 30 days?') &&
                    await write(s => moveToTrash(s, { kind: 'grocery-list', id: list.id }, key)))
                    undo({ id: key, list })
                }}
              >
                <Trash2 />
              </button>
            </div>
            <progress value={percent} max="100" aria-label="Purchased" />
            {list.notes && <p>{list.notes}</p>}
            <Cart key={list.id} rows={rows} list={list} autoFocus={params.get('quick') === 'grocery' && !archive} />
          </section>
        ) : (
          <div className="surface empty">
            <ShoppingBasket />
            <p>{state.lists.length ? 'No matching lists.' : 'Create a list for your next shopping trip.'}</p>
          </div>
        )}
      </div>
      {editor && <ListEditor list={editor} close={() => open(undefined)} />}
      <Meals selected={selected} embedded />
    </>
  )
}
