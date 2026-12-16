import { Archive, DatabaseBackup, Download, HardDrive, Info, SlidersHorizontal, Sun, UserRound } from 'lucide-react'
import { notebookTrashNoteIds } from '../db/trash-notebook'
import { PlannerTrash } from './settings/PlannerTrash'
import { deleteNoteDraft } from './living/draft'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { usePlanner } from '../app/planner'
import { attachImage, compress } from '../db/assets'
import { defaults, preferences, widgets, type DashboardWidget } from '../db/schema'
import { OfflineSettings } from '../pwa/OfflineSettings'
import { DataTools } from './settings/DataTools'
import { NavigationSettings } from './settings/NavigationSettings'

const fields = { weekStart: 'First day of week', clock: 'Time format', format: 'Date format', start: 'Start page' }
const labels = { schedule: 'Schedule', tasks: 'Tasks', care: 'Care', priorities: 'Daily priorities', upcoming: 'Upcoming' }
const accents: Record<string, string> = { Sage: '#a6b69a', Lavender: '#c7bbdd', Peach: '#e8b998', Butter: '#ecdd9f', Orange: '#e69b52', Blush: '#dda6aa', Sand: '#c5b39a', Blue: '#96b3cc' }
const sections = [
  ['profile', 'Profile', UserRound], ['appearance', 'Appearance', Sun],
  ['planner-preferences', 'Planner preferences', SlidersHorizontal], ['navigation', 'Navigation', SlidersHorizontal], ['data', 'Data and backups', DatabaseBackup],
  ['trash', 'Trash', Archive], ['offline', 'Offline & installation', Download], ['storage', 'Storage', HardDrive], ['about', 'About LifeOS', Info],
] as const
export function Settings() {
  const { state, write, setError } = usePlanner()
  const { settings } = state
  const [saved, setSaved] = useState(false)
  const [activeSection, setActiveSection] = useState<(typeof sections)[number][0]>('profile')
  const [widgetOrder, setWidgetOrder] = useState<DashboardWidget[]>(settings.widgetOrder ?? [...widgets])
  const [orderStatus, setOrderStatus] = useState('')
  const widgetFieldset = useRef<HTMLFieldSetElement>(null)
  const orderFocus = useRef<HTMLButtonElement>(null)
  useLayoutEffect(() => {
    if (orderFocus.current) {
      orderFocus.current.focus({ preventScroll: true })
      orderFocus.current = null
    }
  }, [widgetOrder])
  function moveWidget(widget: DashboardWidget, delta: number, button: HTMLButtonElement) {
    const next = [...widgetOrder]
    const at = next.indexOf(widget)
    const into = at + delta
    const neighbor = next[into]
    if (at < 0 || !neighbor) return
    next[at] = neighbor
    next[into] = widget
    orderFocus.current = button
    setWidgetOrder(next)
    setOrderStatus(labels[widget] + ' moved to position ' + (into + 1) + '.')
    setSaved(false)
  }
  const [theme, chooseTheme] = useState(settings.theme)
  const [accent, chooseAccent] = useState(settings.accent)
  const [size, chooseSize] = useState(settings.textSize ?? 'Normal')
  const [previousSettings, setPreviousSettings] = useState(settings)
  if (previousSettings !== settings) {
    setPreviousSettings(settings)
    chooseTheme(settings.theme)
    chooseAccent(settings.accent)
    chooseSize(settings.textSize ?? 'Normal')
    setWidgetOrder(settings.widgetOrder ?? [...widgets])
  }
  const [avatarBusy, setAvatarBusy] = useState(false)
  const avatar = state.assets.find((a) => a.id === settings.avatar)
  const avatarRef = useRef<HTMLImageElement>(null)
  useEffect(() => {
    if (avatar && avatarRef.current) return attachImage(avatarRef.current, avatar.blob)
  }, [avatar])
  function selectAvatar() {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = 'image/jpeg,image/png,image/webp'
    input.onchange = async () => {
      const file = input.files?.[0]
      if (!file) return
      setAvatarBusy(true)
      try {
        const asset = await compress(file)
        await write((d) => { d.assets.push(asset); d.settings.avatar = asset.id })
      } catch { setError('Choose a valid JPEG, PNG or WebP image up to 10 MiB.') }
      finally { setAvatarBusy(false) }
    }
    input.click()
  }
  return (
    <section className="workspace settings settings-workspace">
      <Link className="button settings-back" to="/">‹ Back to planner</Link>
      <h1>Settings</h1>
      <div className="settings-layout">
        <nav className="surface settings-nav" aria-label="Settings sections">
          {sections.map(([id, title, Icon]) => <button key={id} type="button" aria-current={activeSection === id ? 'location' : undefined} onClick={() => {
            setActiveSection(id)
            const section = document.getElementById('settings-' + id)
            const heading = section?.querySelector('h2')
            if (heading instanceof HTMLElement) {
              heading.tabIndex = -1
              heading.focus({ preventScroll: true })
            }
            section?.scrollIntoView({ block: 'start' })
          }}><Icon aria-hidden="true" />{title}</button>)}
        </nav>
        <div className="settings-content">
          <form key={JSON.stringify(settings)} onChange={() => setSaved(false)} onSubmit={async (e) => {
            e.preventDefault()
            const values = new FormData(e.currentTarget)
            const result = preferences.safeParse({ ...settings, widgetOrder: widgetOrder.every((w, i) => w === widgets[i]) ? undefined : widgetOrder, ...Object.fromEntries(Object.keys(fields).map((key) => [key, values.get(key)])), name: values.get('name'), theme, accent, textSize: size, dayStart: values.get('dayStart'), nightStart: values.get('nightStart'), reduced: values.has('reduced'), hidden: widgets.filter((w) => !values.has(w)) })
            if (!result.success || values.get('dayStart') === values.get('nightStart')) { setError('Check your settings and choose different day and night start times.'); return }
            if (await write((d) => {
              const { stopwatch, pomodoroMinutes } = d.settings
              d.settings = {
                ...result.data,
                ...(stopwatch ? { stopwatch } : {}),
                ...(pomodoroMinutes ? { pomodoroMinutes } : {}),
              }
              if (!stopwatch) delete d.settings.stopwatch
              if (!pomodoroMinutes) delete d.settings.pomodoroMinutes
            })) setSaved(true)
          }}>
            <section id="settings-profile" className="surface panel editor">
              <h2 className="wide">Profile</h2>
              <div className="wide settings-avatar-row">
                {avatar ? <img ref={avatarRef} className="settings-avatar" alt="Profile avatar" /> : <span className="settings-avatar settings-initial">{settings.name.trim().charAt(0).toUpperCase() || 'L'}</span>}
                <button type="button" className="button" disabled={avatarBusy} onClick={selectAvatar}>Choose avatar</button>
                {avatar && <button type="button" className="text-button" onClick={() => void write((d) => { delete d.settings.avatar })}>Remove avatar</button>}
              </div>
              <label className="wide">Display name<input name="name" maxLength={40} defaultValue={settings.name} placeholder="Optional" /></label>
              <p className="wide hint">Your profile stays on this device. No account needed.</p>
            </section>
            <section id="settings-appearance" className="surface panel editor">
              <h2 className="wide">Appearance</h2>
              <div className="wide theme-options" role="group" aria-label="Appearance previews">
                {preferences.shape.theme.options.map((v) => <button className="theme-option" key={v} type="button" aria-pressed={theme === v} onClick={() => { chooseTheme(v); setSaved(false) }}><span className={'theme-swatch theme-' + v.toLowerCase().replaceAll(' ', '-')} /><span>{v}</span></button>)}
              </div>
              <label>Theme<select name="theme" value={theme} onChange={(e) => chooseTheme(e.target.value as typeof theme)}>{preferences.shape.theme.options.map((v) => <option key={v}>{v}</option>)}</select></label>
              <label>Text size<select value={size} onChange={(e) => chooseSize(e.target.value as typeof size)}><option>Normal</option><option>Large</option></select></label>
              <label>Day starts<input name="dayStart" type="time" required defaultValue={settings.dayStart ?? '07:00'} /></label>
              <label>Night starts<input name="nightStart" type="time" required defaultValue={settings.nightStart ?? '19:00'} /></label>
              <p className="wide hint">By the sun follows these local clock times; no location access required.</p>
              <div className="wide accent-options" role="group" aria-label="Accent previews">{preferences.shape.accent.options.map((v) => <button type="button" key={v} title={v} aria-label={v + ' accent'} aria-pressed={accent === v} style={{ background: accents[v] }} onClick={() => { chooseAccent(v); setSaved(false) }} />)}</div>
              <label>Accent color<select name="accent" value={accent} onChange={(e) => chooseAccent(e.target.value as typeof accent)}>{preferences.shape.accent.options.map((v) => <option key={v}>{v}</option>)}</select></label>
              <label className="choice"><input type="checkbox" name="reduced" defaultChecked={settings.reduced} />Reduce motion</label>
              <button className="button wide" type="button" onClick={async () => { if (await write((d) => { Object.assign(d.settings, { theme: defaults.theme, accent: defaults.accent, textSize: 'Normal', dayStart: '07:00', nightStart: '19:00', reduced: defaults.reduced }) })) { chooseTheme(defaults.theme); chooseAccent(defaults.accent); chooseSize('Normal') } }}>Restore appearance defaults</button>
            </section>
            <section id="settings-planner-preferences" className="surface panel editor">
              <h2 className="wide">Planner preferences</h2>
              {(Object.keys(fields) as (keyof typeof fields)[]).map((key) => <label key={key}>{fields[key]}<select name={key} defaultValue={settings[key]}>{preferences.shape[key].options.map((v) => <option key={v}>{v}</option>)}</select></label>)}
              <fieldset className="wide" ref={widgetFieldset}>
                <legend>Dashboard widgets</legend>
                <p className="hint">Choose what to show and in what order. Save settings to apply.</p>
                <ol className="widget-order">
                  {widgetOrder.map((widget, index) => (
                    <li key={widget}>
                      <label className="choice">
                        <input type="checkbox" name={widget} defaultChecked={!settings.hidden.includes(widget)} />
                        {labels[widget]}
                      </label>
                      <div className="data-actions">
                        <button className="button" type="button" aria-label={'Move ' + labels[widget] + ' up'} aria-disabled={index === 0} onClick={(event) => moveWidget(widget, -1, event.currentTarget)}>Up</button>
                        <button className="button" type="button" aria-label={'Move ' + labels[widget] + ' down'} aria-disabled={index === widgetOrder.length - 1} onClick={(event) => moveWidget(widget, 1, event.currentTarget)}>Down</button>
                      </div>
                    </li>
                  ))}
                </ol>
                <button className="button" type="button" onClick={() => {
                  setWidgetOrder([...widgets])
                  setOrderStatus('Default widget order restored.')
                  setSaved(false)
                }}>Reset widget order</button>
                <button className="button" type="button" onClick={() => {
                  for (const input of widgetFieldset.current?.querySelectorAll<HTMLInputElement>('input[type="checkbox"]') ?? []) input.checked = true
                  setWidgetOrder([...widgets])
                  setOrderStatus('Default widget visibility and order selected. Save settings to apply.')
                  setSaved(false)
                }}>Reset dashboard layout</button>
                <p className="sr-only" role="status">{orderStatus}</p>
              </fieldset>
            </section>
            <div className="actions settings-save"><span role="status">{saved ? 'Settings saved' : ''}</span><button className="button dark">Save settings</button></div>
          </form>
          <NavigationSettings />
          <div id="settings-data"><DataTools /></div>
          <NoteTrash />
          <div className="settings-section-anchor" id="settings-offline"><OfflineSettings /></div>
          <Storage />
          <section id="settings-about" className="surface panel"><h2>About LifeOS</h2><p>Free, open-source, local-first planner. MIT license. No mandatory accounts, telemetry or paid APIs.</p><p className="hint">Browser storage and ordinary exports are not encrypted. Keep backups somewhere private.</p></section>
        </div>
      </div>
    </section>
  )
}
function Storage() {
  const { state } = usePlanner()
  const [estimate, setEstimate] = useState<StorageEstimate>()
  const [message, setMessage] = useState('')
  async function refresh() { try { setEstimate(await navigator.storage.estimate()) } catch { setMessage('Storage estimates unavailable.') } }
  return <section id="settings-storage" className="surface panel"><h2>Storage</h2><p>{state.assets.length} images · {(state.assets.reduce((n, a) => n + a.blob.size, 0) / 1048576).toFixed(2)} MiB</p>{estimate && <p>Estimated browser use: {((estimate.usage ?? 0) / 1048576).toFixed(2)} MiB{estimate.quota !== undefined ? ' of ' + (estimate.quota / 1048576).toFixed(0) + ' MiB quota' : ''}</p>}<div className="data-actions"><button className="button" onClick={() => void refresh()}>Check storage</button><button className="button" onClick={async () => { try { setMessage(await navigator.storage.persist() ? 'Persistent storage granted.' : 'Persistent storage not granted. Keep backups.') } catch { setMessage('Persistent storage unavailable.') } }}>Request persistent storage</button></div><p role="status">{message}</p></section>
}

function NoteTrash() {
  const { state, write } = usePlanner()
  const managed = new Set(state.trash.flatMap(({payload:p}) => p.kind === 'notebook-note' || p.kind === 'notebook-folder' ? notebookTrashNoteIds(p) : []))
  const notes = state.notes.filter(n => n.trash && !managed.has(n.id))
  return <section id="settings-trash" className="surface panel"><h2>Trash</h2><PlannerTrash /><h3>Older Notebook Trash</h3><p className="hint">Notes deleted by an earlier LifeOS version do not expire automatically. Restore them here or delete them explicitly.</p>{notes.length === 0 ? <p>No deleted notes.</p> : <ul className="settings-trash-list">{notes.map((n) => <li key={n.id}><span>{n.title || 'Untitled note'}</span><button className="button" onClick={() => void write((d) => { const note = d.notes.find((x) => x.id === n.id && x.trash); if (note) note.trash = false })}>Restore</button><button className="text-button danger" onClick={() => { if (window.confirm('Permanently delete this note? This cannot be undone.')) void write((d) => { d.notes = d.notes.filter((x) => x.id !== n.id || !x.trash) }).then(ok=>{if(ok)deleteNoteDraft(n.id)}) }}>Delete permanently</button></li>)}</ul>}</section>
}
