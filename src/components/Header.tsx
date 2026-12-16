import { Tools } from './Tools'
import logo from '../art/stones.svg'
import { useEffect, useState } from 'react'
import { ShoppingBag, Notebook, Heart, Sun, BookOpenCheck, Settings, Menu, ShieldCheck } from 'lucide-react'
import { Link, NavLink, useLocation } from 'react-router'
import { Dialog } from './Dialog'
import { navigationEvent, navigationGroups, navigationKey, readNavigation, type NavigationGroup, type NavigationPreferences } from './navigation-preferences'

interface Props {
  search: string
  sample: boolean
}

function Navigation({
  search,
  onSelect,
  sample,
  prefs,
}: {
  sample: boolean
  search: string
  onSelect?: () => void
  prefs: NavigationPreferences
}) {
  const { pathname } = useLocation()
  const isGroup = (name: NavigationGroup) => navigationGroups[name].some(([id]) => id === pathname)
  const health = isGroup('Health')
  const home = isGroup('Home & Money')
  const rules = pathname === '/rules'
  const notes = isGroup('Notes')
  const section = health ? 'Health' : home ? 'Home & Money' : notes ? 'Notes' : 'Day'
  // A hidden section's deep link still works; keep the current page visible while visiting it.
  const links = sample
    ? navigationGroups.Day.filter(([id]) => id === '/' || id === '/upcoming')
    : prefs[section].filter(item => !item.hidden || item.id === pathname).map(item => [item.id,item.label] as const)
  return (
    <nav aria-label="Planner">
      {!sample && (
        <div className="groups">
          <Link className={!health && !home && !notes && !rules ? 'chosen' : ''} onClick={onSelect} to={'/' + search}>
            <Sun aria-hidden />
            Day
          </Link>
          <Link className={health ? 'chosen' : ''} onClick={onSelect} to={'/care' + search}>
            <Heart aria-hidden />
            Health
          </Link>
          <Link className={home ? 'chosen' : ''} onClick={onSelect} to={'/groceries' + search}>
            <ShoppingBag aria-hidden />
            Home &amp; Money
          </Link>
          <Link className={notes ? 'chosen' : ''} onClick={onSelect} to={'/notebook' + search}>
            <Notebook aria-hidden />
            Notes
          </Link>
          <NavLink className={rules ? 'chosen' : ''} to={'/rules' + search} onClick={onSelect} end>
            <BookOpenCheck aria-hidden />
            Rules
          </NavLink>
        </div>
      )}
      {!rules && <div className="subnav">
        {links.map(([url, title]) => (
          <NavLink key={url} to={url + search} end onClick={onSelect}>
            {title}
          </NavLink>
        ))}
      </div>}
      {!sample && (
        <NavLink
          className="settings-link"
          aria-label="Settings"
          title="Settings"
          to={'/settings' + search}
          onClick={onSelect}
        >
          <Settings aria-hidden />
          <span>Settings</span>
        </NavLink>
      )}
    </nav>
  )
}
export function Header({ search, sample }: Props) {
  const [panel, setPanel] = useState<'privacy' | 'menu' | null>(null)
  const [prefs, setPrefs] = useState(readNavigation)
  useEffect(() => {
    const refresh = () => setPrefs(readNavigation())
    const storage = (event: StorageEvent) => { if (event.key === navigationKey || event.key === null) refresh() }
    window.addEventListener(navigationEvent, refresh)
    window.addEventListener('storage', storage)
    return () => {
      window.removeEventListener(navigationEvent, refresh)
      window.removeEventListener('storage', storage)
    }
  }, [])
  const close = () => setPanel(null)
  return (
    <header className="topbar">
      <div className="frame header-inner">
        <Link to="/" className="wordmark" aria-label="LifeOS today">
          <img src={logo} width="34" height="34" alt="" />
          LifeOS
        </Link>
        <Navigation sample={sample} search={search} prefs={prefs} />
        <div className="tools">
          {!sample && <Tools search={search} />}
          <button
            className="privacy"
            onClick={() => setPanel('privacy')}
            aria-haspopup="dialog"
            aria-label="Local only"
          >
            <ShieldCheck aria-hidden="true" />
            <span>Local only</span>
          </button>
          <button
            className="icon-button mobile-menu"
            onClick={() => setPanel('menu')}
            aria-label="Open navigation"
            aria-haspopup="dialog"
          >
            <Menu aria-hidden="true" />
          </button>
        </div>
      </div>
      {panel === 'menu' && (
        <Dialog title="Navigation" onDismiss={close}>
          <Navigation sample={sample} search={search} prefs={prefs} onSelect={close} />
          {!sample && <Tools search={search} finish={close} />}
        </Dialog>
      )}
      {panel === 'privacy' && (
        <Dialog title="Local only" onDismiss={close}>
          <p>
            LifeOS works without an account. Your planner stays in this browser. There’s no tracking or cloud
            sync.
          </p>
          <p>
            Local browser data isn’t encrypted by LifeOS. Other users of this browser may see it. Clearing
            site data or closing a private session can erase it.
          </p>
        </Dialog>
      )}
    </header>
  )
}
