import { ArrowDown, ArrowUp, GripVertical, Repeat2, Flag } from 'lucide-react'
import { usePlanner } from '../../app/planner'
import { dayKey, parseDay } from '../../lib/date'
import { prettyTime, prettyDate, reorder, toggle, type Row } from './domain'

export function TaskList({
  rows,
  manual = false,
  detail = false,
}: {
  rows: Row[]
  manual?: boolean
  detail?: boolean
}) {
  const { state, write, edit } = usePlanner()
  const move = (id: string, target: string) => void write((d) => reorder(d, id, target))
  return (
    <ul className="task-list">
      {rows.map((row, i) => {
        const { task: t, date, completed, checked } = row
        const meta = [
          prettyTime(t.time, state.settings),
          t.category,
          ...t.tags.map((tag) => '#' + tag),
        ].filter(Boolean)
        return (
          <li
            key={t.id + date}
            onDragOver={(e) => {
              if (manual) e.preventDefault()
            }}
            onDrop={(e) => {
              if (!manual) return
              e.preventDefault()
              const id = e.dataTransfer.getData('application/x-lifeos')
              if (rows.some((r) => r.task.id === id)) move(id, t.id)
            }}
          >
            <div className="row-main">
              {manual && (
                <span
                  draggable
                  onDragStart={(e) => e.dataTransfer.setData('application/x-lifeos', t.id)}
                  className="grip"
                  title="Drag to reorder"
                >
                  <GripVertical aria-hidden />
                </span>
              )}
              <label className="tick">
                <input
                  type="checkbox"
                  aria-label={t.title}
                  checked={completed}
                  onChange={() => void write((d) => toggle(d, row))}
                />
              </label>
              <button className="item-title" onClick={() => edit({ row, date })}>
                <span className="sr-only">Edit </span>
                <span className={completed ? 'strike' : ''}>{t.title}</span>
                {t.repeat !== 'none' && <Repeat2 aria-label={t.repeat} />}
                {t.priority !== 'Normal' && (
                  <span className={'flag ' + t.priority}>
                    <Flag aria-hidden />
                    {t.priority}
                  </span>
                )}
                {detail && (
                  <small className={!completed && date < dayKey(new Date()) ? 'danger' : ''}>
                    {!completed && date < dayKey(new Date()) ? 'Overdue · ' : ''}
                    {prettyDate(parseDay(date)!, state.settings)}
                  </small>
                )}
                {!!meta.length && <small>{meta.join(' · ')}</small>}
              </button>
              {manual && (
                <div className="move">
                  {[-1, 1].map((dir) => {
                    const neighbor = rows[i + dir],
                      up = dir < 0
                    return (
                      <button
                        key={dir}
                        className="icon-button"
                        disabled={!neighbor}
                        aria-label={'Move ' + t.title + (up ? ' up' : ' down')}
                        onClick={() => neighbor && move(t.id, neighbor.task.id)}
                      >
                        {up ? <ArrowUp aria-hidden /> : <ArrowDown aria-hidden />}
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
            {t.subs.map((s) => (
              <label key={s.id} className="sub">
                <input
                  type="checkbox"
                  checked={checked.includes(s.id)}
                  onChange={() => void write((d) => toggle(d, row, s.id))}
                />
                {s.title}
              </label>
            ))}
          </li>
        )
      })}
    </ul>
  )
}
