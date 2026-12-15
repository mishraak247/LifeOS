import { Link } from 'react-router'
import { useState } from 'react'
import { ArrowRight, BookOpen } from 'lucide-react'
import { usePlanner } from '../app/planner'

const topics = [
  [
    'Plan your day',
    'tasks',
    'Choose a date on Today. Add a task and set a time to place it on your schedule. Calendar adds events. Work groups tasks by project. Upcoming shows the next seven days. Set a reminder for a follow-up.',
  ],
  [
    'Make time to focus',
    'timer',
    'Pick a task, choose a duration and start. Switch between the workspace and flip display, or use the separate stopwatch. Record a completed session to see it in history.',
  ],
  [
    'Build a routine',
    'care',
    'Choose a weekday in Self-care. Add steps and link products. Set repeat days in Habits, record values or choices in Trackers, and log workouts and supplement stock in Health.',
  ],
  [
    'Plan meals and shopping',
    'groceries',
    'Create a dated list, add quantities and check off purchases. Add dishes to meal slots, copy a previous week, or send ingredients from Recipes to a shopping list.',
  ],
  [
    'Track money and goals',
    'money',
    'Select INR, USD, EUR or GBP. Enter income and expenses, then mark bills paid when settled. Each currency stays separate. Set milestones in Goals.',
  ],
  [
    'Capture an idea',
    'notebook',
    'Start with a template or blank page. Add a photo and wait for Saved. Use Vision board to arrange and group photos, notes and stickers. Export PNG for sharing.',
  ],
  [
    'Reflect and review',
    'rules',
    'Write a principle and mark a reflection. In Notes, the local Assistant can summarize your week or suggest a task for your approval.',
  ],
] as const

export function Welcome({ date }: { date: string }) {
  const { state, edit } = usePlanner()
  const [hidden, hide] = useState(() => {
    try {
      return localStorage.getItem('lifeos.welcome') === 'dismissed'
    } catch {
      return false
    }
  })
  if (hidden || Object.values(state).some((value) => Array.isArray(value) && value.length)) return null
  return (
    <div className="welcome surface">
      <BookOpen aria-hidden />
      <span>
        <strong>Welcome to LifeOS</strong> · Add your first task to get started. Your planner lives in
        this browser.
      </span>
      <button type="button" className="button" onClick={() => edit({ date })}>
        Add your first task
      </button>
      <Link to="/guide">
        Get started <ArrowRight aria-hidden />
      </Link>
      <button
        onClick={() => {
          hide(true)
          try {
            localStorage.setItem('lifeos.welcome', 'dismissed')
          } catch {
            /* This visit only. */
          }
        }}
      >
        Dismiss welcome
      </button>
    </div>
  )
}

export function Guide({ startExample }: { startExample: () => void }) {
  const region = new Intl.DateTimeFormat().resolvedOptions()
  return (
    <article className="guide">
      <header className="surface panel">
        <h1>Your first day with LifeOS</h1>
        <p>
          Plan your time, routines, meals and money in one free, open-source planner. Start without an
          account. Your records stay in this browser profile.
        </p>
        <div className="flow">
          <Link className="button dark" to="/">
            Open Today
          </Link>
          <Link className="button" to="/settings">
            Personalize LifeOS
          </Link>
          <button type="button" className="button" onClick={startExample}>
            Try an example week
          </button>
        </div>
        <p>
          The example week is read-only. Exit it to return to your planner. Use the navigation menu on small screens.
        </p>
        <p>
          Dates and times follow this device ({region.locale} · {region.timeZone}). In Settings you can change
          the date format, clock, week start, text size and theme.
        </p>
      </header>
      <h2>Explore the planner</h2>
      <div className="guide-grid">
        {topics.map(([label, path, description]) => (
          <section className="surface panel" key={path}>
            <h3>
              <Link to={'/' + path}>
                {label} <ArrowRight aria-hidden />
              </Link>
            </h3>
            <p>{description}</p>
          </section>
        ))}
      </div>
      <section className="surface panel">
        <h2>Install and use offline</h2>
        <p>
          Open Settings → Offline &amp; installation. Choose Prepare offline and wait for Offline ready. Use
          Install app in your browser menu or Add to Home Screen where available. If installation is
          unavailable, bookmark the planner. Close all tabs and reopen after updates.
        </p>
        <h2>Help and frequently asked questions</h2>
        <details>
          <summary>How do I back up or move my planner?</summary>
          <p>
            Every week and before an upgrade, open Settings and export a complete ZIP. Save it privately
            outside the browser. Use Selective import to review conflicts. Restore ZIP replaces the
            destination planner and clears temporary drafts. Back up the destination first.
          </p>
        </details>
        <details>
          <summary>Where did my records go?</summary>
          <p>
            Use the original device, browser profile and exact web address, including the port. Check Trash
            within 30 days for supported deletions. Clearing site data, browser eviction or closing private
            browsing can erase records. Offline installation is separate from backup.
          </p>
        </details>
        <details>
          <summary>What if a note fails to save?</summary>
          <p>
            Keep the editor open. Download unsaved changes, free storage and retry. In Notebook choose Recover
            from file to import emergency JSON as a new note. Check all photos. Failed writes and
            interruptions can prevent recovery.
          </p>
        </details>
        <details>
          <summary>Can people share a device?</summary>
          <p>
            Use separate operating system accounts or separate browser profiles. Anyone using your browser
            profile can see and change your planner. There is no sign-in or cross-device sync.
          </p>
        </details>
      </section>
      <section className="surface panel">
        <h2>Privacy policy</h2>
        <p>
          LifeOS stores planner records, images and recovery drafts locally in IndexedDB and browser storage.
          Browser storage and ordinary exports are unencrypted. LifeOS has no advertising, telemetry or
          account service. The application does not send planner records to a server.
        </p>
        <p>
          Loading or updating the site requests static files. The hosting provider may process network
          information such as your IP address and request time. External links open other services under their
          own policies. Keep personal data out of reports.
        </p>
        <p>
          To remove data, first export what you need. Reset the planner in Settings and clear this site’s
          browser data. Delete downloaded copies separately.
        </p>
        <h2>Terms of use</h2>
        <p>
          LifeOS is provided as is under the MIT license. Use it for personal planning. Keep independent
          backups and verify important dates, amounts and health information. Availability and recovery cannot
          be guaranteed. These terms do not limit rights under applicable law.
        </p>
        <h2>LifeOS 1.0.0 · Changes and credits</h2>
        <p>
          This version adds emergency note imports, shared Focus audio controls, a getting-started guide and
          offline update improvements.
        </p>
        <p>
          <a href="./LifeOS-LICENSE.txt">MIT license</a> ·{' '}
          <a href="./JS-LICENSES.md" download>
            Dependency credits
          </a>{' '}
          · <a href="./DM-Sans-LICENSE.txt">DM Sans license</a>
        </p>
        <p>
          <a href="https://github.com/mishraak247/LifeOS">Source and feedback</a> ·{' '}
          <a href="https://github.com/mishraak247/LifeOS/issues/new">Report a bug on GitHub</a>. A GitHub
          account may be required to post. Use fictional examples.
        </p>
      </section>
    </article>
  )
}
