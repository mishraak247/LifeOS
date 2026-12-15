import { useState } from 'react'
import { usePlanner } from '../app/planner'
import { Dialog } from '../components/Dialog'
import type { Product } from '../db/schema'

import { Photo, Upload } from './living/Photo'
import type { Asset } from '../db/living'
import { Link } from 'react-router'
import { addProducts } from './living/domain'
export function Products() {
  const { state, write, error, setError } = usePlanner()
  const [asset, attach] = useState<Asset>(),
    [list, choose] = useState('')
  const [item, set] = useState<Product | null>(null),
    [busy, wait] = useState(false)
  function close() {
    attach(undefined)
    set(null)
    setError('')
  }
  return (
    <>
      <div className="bar">
        <h1>Products · {state.products.length}</h1>
        <button
          className="button dark"
          onClick={() =>
            set({
              id: crypto.randomUUID(),
              title: '',
              category: 'Personal',
              quantity: 1,
              buy: false,
              notes: '',
              photo: '',
            })
          }
        >
          Add product
        </button>
      </div>
      {state.products.some((p) => p.buy) && (
        <div className="flow">
          <select aria-label="Shopping list" value={list} onChange={(e) => choose(e.target.value)}>
            <option value="">Choose shopping list</option>
            {state.lists
              .filter((l) => !l.archived)
              .map((l) => (
                <option key={l.id} value={l.id}>
                  {l.title} · {l.date}
                </option>
              ))}
          </select>
          <button
            className="button"
            disabled={
              !list ||
              !state.products.some(
                (p) => p.buy && !state.items.some((i) => i.listId === list && i.productId === p.id),
              )
            }
            onClick={() => void write((s) => addProducts(s, list))}
          >
            Add flagged products
          </button>
          <Link className="text-button" to={'/groceries?list=' + list}>
            Groceries
          </Link>
        </div>
      )}
      <div className="tiles">
        {state.products.map((p) => (
          <article className="surface panel" key={p.id}>
            {p.photo && <Photo id={p.photo} />}
            <h2>{p.title}</h2>
            <small>
              {p.category} · {p.quantity} in stock
            </small>
            <p>{p.notes}</p>
            <label className="choice">
              <input
                type="checkbox"
                checked={p.buy}
                onChange={() =>
                  void write((d) => {
                    d.products.find((x) => x.id === p.id)!.buy = !p.buy
                  })
                }
              />
              To buy
            </label>
            <button className="button" onClick={() => set(p)}>
              Edit product
            </button>
          </article>
        ))}
      </div>
      {item && (
        <Dialog title="Product" onDismiss={close}>
          <form
            className="editor"
            onSubmit={async (e) => {
              e.preventDefault()
              if (
                await write((d) => {
                  d.products = d.products.filter((p) => p.id !== item.id)
                  d.products.push(item)
                  if (asset && item.photo === asset.id) d.assets.push(asset)
                })
              )
                close()
            }}
          >
            <label className="wide">
              Product name
              <input
                value={item.title}
                maxLength={160}
                required
                onChange={(e) => set({ ...item, title: e.target.value })}
              />
            </label>
            <label>
              Category
              <input
                value={item.category}
                maxLength={160}
                required
                onChange={(e) => set({ ...item, category: e.target.value })}
              />
            </label>
            <label>
              Quantity
              <input
                type="number"
                min="0"
                required
                value={item.quantity}
                onChange={(e) => set({ ...item, quantity: Number(e.target.value) })}
              />
            </label>
            <label className="wide">
              Notes
              <textarea
                value={item.notes}
                maxLength={5000}
                onChange={(e) => set({ ...item, notes: e.target.value })}
              />
            </label>
            <Upload
              busy={wait}
              onPhoto={(a) => {
                attach(a)
                set({ ...item, photo: a.id })
              }}
            />
            {item.photo && (
              <button type="button" onClick={() => set({ ...item, photo: '' })}>
                Remove photo
              </button>
            )}
            <button className="button dark wide" disabled={busy}>
              Save product
            </button>
          </form>
          {state.products.some((p) => p.id === item.id) && (
            <button
              className="danger text-button"
              onClick={async () => {
                if (
                  window.confirm('Delete product and unlink it from routines?') &&
                  (await write((d) => {
                    d.products = d.products.filter((p) => p.id !== item.id)
                    for (const i of d.items) if (i.productId === item.id) delete i.productId
                    for (const h of d.habits)
                      if (h.stepLinks) h.stepLinks = h.stepLinks.filter((x) => x.product !== item.id)
                    for (const h of d.habits)
                      if (h.products) h.products = h.products.filter((id) => id !== item.id)
                  }))
                )
                  close()
              }}
            >
              Delete product
            </button>
          )}
          {error && <p role="alert">{error}</p>}
        </Dialog>
      )}
    </>
  )
}
