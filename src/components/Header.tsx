import { Tools } from './Tools'
import logo from '../art/stones.svg'
import { useState } from 'react'
import { ShoppingBag, Notebook, Heart, Sun, BookOpenCheck, Settings, Eye, Menu, ShieldCheck, X } from 'lucide-react'
import { Link, NavLink, useLocation } from 'react-router'
import { Dialog } from './Dialog'

interface Props {
  search: string
  sample: boolean
  toggleSample: () => void
}

function Navigation({
  search,
  onSelect,
  sample,
}: {
  sample: boolean
  search: string
  onSelect?: () => void
}) {
  const { pathname } = useLocation()
  const health = ['/care', '/habits', '/trackers', '/products', '/fitness', '/supplements'].includes(pathname)
  const home = ['/groceries', '/meals', '/recipes', '/money', '/goals'].includes(pathname)
  const rules = pathname === '/rules'
  const notes = ['/notebook', '/vision', '/assistant'].includes(pathname)
  const day = [
    ['/', 'Today'],
    ['/tasks', 'Tasks'],
    ['/calendar', 'Calendar'],
    ['/work', 'Work'],
    ['/upcoming', 'Upcoming'],
    ['/timer', 'Timer'],
    ['/reminders', 'Reminders'],
  ] as const
  const care = [
    ['/care', 'Self-care'],
    ['/habits', 'Habits'],
    ['/trackers', 'Trackers'],
    ['/products', 'Products'],
    ['/fitness', 'Fitness'],
    ['/supplements', 'Supplements'],
  ] as const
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
          <Link className={notes ? 'chosen' : ''} onClick={onSelect} to="/notebook">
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
        {(sample
          ? day.filter(([url]) => url === '/' || url === '/upcoming')
          : health
            ? care
            : home
              ? ([
                  ['/groceries', 'Groceries'],
                  ['/meals', 'Meals'],
                  ['/recipes', 'Recipes'],
                  ['/money', 'Money'],
                  ['/goals', 'Goals'],
                ] as const)
              : notes
                ? ([['/notebook', 'Notebook'], ['/vision', 'Vision board'], ['/assistant', 'Assistant']] as const)
                : day
        ).map(([url, title]) => (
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
export function Header({ search, sample, toggleSample }: Props) {
  const [panel, setPanel] = useState<'privacy' | 'menu' | null>(null)
  const close = () => setPanel(null)
  return (
    <header className="topbar">
      <div className="frame header-inner">
        <Link to="/" className="wordmark" aria-label="LifeOS today">
          <img src={logo} width="34" height="34" alt="" />
          LifeOS
        </Link>
        <Navigation sample={sample} search={search} />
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
          <button className="button sample-button" onClick={toggleSample} aria-pressed={sample} aria-label={sample ? 'Exit sample' : 'View sample'}>
            {sample ? <X aria-hidden="true" /> : <Eye aria-hidden="true" />}
            <span>{sample ? 'Exit sample' : 'View sample'}</span>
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
          <Navigation sample={sample} search={search} onSelect={close} />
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
            “View sample” shows a read-only fictional week starting on the selected date. Exit the sample or
            reload to clear it.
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
