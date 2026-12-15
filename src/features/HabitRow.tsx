import { usePlanner } from '../app/planner'
import type { Habit } from '../db/schema'
import { checkHabit } from './modules'
import { prettyTime } from './tasks/domain'

export function HabitRow({ h, date }: { h: Habit; date: string }) {
  const { state, write } = usePlanner()
  const check = state.checks.find((c) => c.habitId === h.id && c.date === date)
  const steps = check?.steps ?? h.steps
  return (
    <div className="routine">
      <div className="choice">
        <input
          type="checkbox"
          aria-label={h.title}
          checked={!!check?.done}
          onChange={() => void write((s) => checkHabit(s, h.id, date))}
        />
        <strong className={check?.done ? 'strike' : ''}>{h.title}</strong>
        {h.time && <small>{prettyTime(h.time, state.settings)}</small>}
      </div>
      {!!steps.length && (
        <small>
          {steps.filter((step) => check?.checked.includes(step)).length}/{steps.length} steps
        </small>
      )}
      {steps.map((step) => (
        <label className="sub" key={step}>
          <input
            type="checkbox"
            checked={!!check?.checked.includes(step)}
            onChange={() => void write((s) => checkHabit(s, h.id, date, step))}
          />
          {step}{' '}
          {state.products.find((p) => p.id === h.stepLinks?.find((x) => x.step === step)?.product)?.title}
        </label>
      ))}
      {h.notes && <small>{h.notes}</small>}
      {state.products
        .filter((p) => h.products?.includes(p.id))
        .map((p) => (
          <small key={p.id}>
            {p.title}
            {p.buy ? ' · To buy' : ''}
          </small>
        ))}
    </div>
  )
}
