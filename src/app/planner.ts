import { deleteNoteDraft } from '../features/living/draft'
import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { ZodError } from 'zod'
import { produce } from 'immer'
import { references } from '../db/living'
import { blank, checked, unexpiredPlanner, type Planner } from '../db/schema'
import type { PlannerDB } from '../db/repository'
import type { Row } from '../features/tasks/domain'

type Edit = { date: string; row?: Row; projectId?: string; column?: string; prefill?: { title: string; time?: string } }
export function useStore(initial: Planner, db: PlannerDB, sample: boolean) {
  const [state, setState] = useState(initial)
  const [undo, setUndo] = useState<{ trashId: string } | { snapshot: Planner } | null>(null)
  const [error, setError] = useState('')
  const [editor, edit] = useState<Edit | null>(null)
  const queue = useRef(Promise.resolve())
  const version = useRef(0)
  const current = useRef(initial)
  const committed = useRef(initial)
  const prefs = state.settings
  useEffect(() => {
    const media = window.matchMedia?.('(prefers-color-scheme: dark)')
    function apply() {
      const root = document.documentElement.dataset
      const now = new Date()
      const clock = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0')
      const day = prefs.dayStart ?? '07:00', night = prefs.nightStart ?? '19:00'
      const daylight = day < night ? clock >= day && clock < night : clock >= day || clock < night
      root.dark = String(prefs.theme === 'Dark' || (prefs.theme === 'System' && !!media?.matches) || (prefs.theme === 'By the sun' && !daylight))
      root.textSize = prefs.textSize ?? 'Normal'
      root.accent = prefs.accent
      root.reduce = String(prefs.reduced)
    }
    apply()
    media?.addEventListener('change', apply)
    const timer = window.setInterval(apply, 30000)
    document.addEventListener('visibilitychange', apply)
    return () => {
      media?.removeEventListener('change', apply)
      clearInterval(timer)
      document.removeEventListener('visibilitychange', apply)
    }
  }, [prefs])

  async function write(update: (draft: Planner) => void, undoTrash: boolean | string = false, options?: { clearNotebookRecovery?: boolean }) {
    if (sample) return false
    const generation = version.current
    setError('')
    try {
      const previous = current.current
      const draft = unexpiredPlanner(produce(previous, (d) => {
        update(d)
      }))
      const refs = references(draft)
      const next = checked(
        draft.assets.every((a) => refs.has(a.id))
          ? draft
          : { ...draft, assets: draft.assets.filter((a) => refs.has(a.id)) },
        previous,
      )
      current.current = next
      setState(next)
      setUndo(typeof undoTrash === 'string' ? { trashId: undoTrash } : undoTrash ? { snapshot: previous } : null)
      // Publish changes immediately. On failure, discard every queued snapshot based on the failed one.
      const pending = queue.current.then(async () => {
        if (generation !== version.current) return
        try {
          const before = committed.current
          const saved = await db.save(next, options)
          if (before.notes !== saved.notes) {
            const ids = new Set(saved.notes.map(n => n.id))
            for (const n of before.notes) if (!ids.has(n.id)) deleteNoteDraft(n.id)
          }
          committed.current = saved
        } catch (e) {
          version.current++
          current.current = committed.current
          setState(committed.current)
          setUndo(null)
          throw e
        }
      })
      queue.current = pending.catch(() => undefined)
      await pending
      return generation === version.current
    } catch (e) {
      setError(
        e instanceof ZodError
          ? 'Check your dates, titles and field lengths. Weekday series must start on a weekday.'
          : e instanceof Error && e.name === 'Error'
            ? e.message
            : 'Could not save. Check browser storage permissions and free space, then retry.',
      )
      return false
    }
  }
  return {
    state: sample ? blank() : state,
    db,
    sample,
    write,
    editor,
    edit,
    error,
    setError,
    undo,
    setUndo,
  }
}
export const PlannerContext = createContext<ReturnType<typeof useStore> | null>(null)
export function usePlanner() {
  return useContext(PlannerContext)!
}
