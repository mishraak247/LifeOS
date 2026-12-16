import { useLayoutEffect, useRef, useState } from 'react'
import { canHideNavigation, navigationGroupNames, navigationGroups, normalizeNavigation, readNavigation, saveNavigation, type NavigationEntry, type NavigationGroup } from '../../components/navigation-preferences'

export function NavigationSettings() {
  const [draft, setDraft] = useState(readNavigation)
  const [group, setGroup] = useState<NavigationGroup>('Day')
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const rows = draft[group]
  const moveFocus = useRef<HTMLButtonElement>(null)
  useLayoutEffect(() => {
    moveFocus.current?.focus({ preventScroll: true })
    moveFocus.current = null
  }, [rows])

  function setRows(next: NavigationEntry[]) {
    setDraft(current => ({ ...current, [group]: next }))
    setStatus('')
    setError('')
  }
  function move(index: number, by: number, control: HTMLButtonElement) {
    const next = [...rows], to = index + by
    const selected = next[index], neighbor = next[to]
    if (!selected || !neighbor) return
    next[index] = neighbor
    next[to] = selected
    moveFocus.current = control
    setRows(next)
    setStatus(`Moved ${selected.label || navigationGroups[group].find(([id]) => id === selected.id)?.[1]} to position ${to+1}. Save to apply.`)
  }
  return <section id="settings-navigation" className="surface panel settings-navigation-panel">
    <h2>Navigation</h2>
    <p className="hint">Customize the link names, order and visibility within a group. This affects menus, not routes or records. Rules, Settings and each group’s first page stay available. These preferences live in this browser and are not included in planner backups.</p>
    <form onSubmit={event => {
      event.preventDefault()
      const next = normalizeNavigation({ version: 1, groups: draft })
      if (!saveNavigation(next)) { setStatus(''); setError('Browser storage is unavailable. Navigation preferences were not saved.'); return }
      setDraft(next)
      setError('')
      setStatus('Navigation preferences saved.')
    }}>
      <label>Navigation group<select value={group} onChange={event => setGroup(event.target.value as NavigationGroup)}>
        {navigationGroupNames.map(name => <option key={name}>{name}</option>)}
      </select></label>
      <ol className="nav-preference-list">
        {rows.map((row,index) => {
          const original = navigationGroups[group].find(([id]) => id === row.id)?.[1] ?? row.id
          return <li className="nav-preference-row" key={row.id}>
            <label>{original}<input aria-label={original+' menu name'} maxLength={32} value={row.label} onChange={event => setRows(rows.map((item,i) => i===index ? {...item,label:event.target.value} : item))} /></label>
            <label className="nav-pref-show"><input type="checkbox" checked={!row.hidden} disabled={!canHideNavigation(row.id)} aria-label={'Show '+original+' in menu'} onChange={event => setRows(rows.map((item,i) => i===index ? {...item,hidden:!event.target.checked} : item))} />Show</label>
            <button className="button" type="button" aria-disabled={index === 0} aria-label={'Move '+original+' up'} onClick={event => move(index,-1,event.currentTarget)}>Up</button>
            <button className="button" type="button" aria-disabled={index === rows.length-1} aria-label={'Move '+original+' down'} onClick={event => move(index,1,event.currentTarget)}>Down</button>
          </li>
        })}
      </ol>
      <div className="data-actions">
        <button className="button dark" type="submit">Save navigation</button>
        <button className="button" type="button" onClick={() => {
          if (!saveNavigation(null)) { setStatus(''); setError('Browser storage is unavailable. Navigation preferences were not reset.'); return }
          setDraft(readNavigation()); setError(''); setStatus('Navigation reset to defaults.')
        }}>Reset navigation</button>
      </div>
      <p role="status">{status}</p>
      {error && <p role="alert">{error}</p>}
    </form>
  </section>
}
