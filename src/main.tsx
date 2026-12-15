import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router'
import { App } from './app/App'
import { Recovery } from './components/Recovery'
import { PlannerDB } from './db/repository'
import './styles/base.css'
import './styles/shell.css'
import './styles/home.css'
import './styles/week.css'
import './styles/planner.css'

const root = createRoot(document.getElementById('root')!)
async function start() {
  try {
    const db = new PlannerDB()
    const initial = await db.initialize()
    const home = initial.settings.start
    if (!location.hash && home !== 'Home') history.replaceState(null, '', '#/' + home.toLowerCase())
    root.render(
      <StrictMode>
        <Recovery>
          <HashRouter>
            <App db={db} initial={initial} />
          </HashRouter>
        </Recovery>
      </StrictMode>,
    )
  } catch {
    root.render(
      <main className="frame surface message" role="alert">
        <h1>Planner unavailable</h1>
        <p>
          LifeOS couldn't read local data. Check that browser storage is allowed and close other LifeOS tabs.
          Your planner hasn’t been reset.
        </p>
        <button className="button" onClick={() => location.reload()}>
          Try again
        </button>
      </main>,
    )
  }
}
void start()
import './styles/modules.css'
import './styles/living.css'

import './styles/settings.css'

import './styles/money.css'
import './styles/vision.css'

import './styles/goals.css'

import './styles/health.css'

import './styles/productivity.css'

import './styles/release.css'
