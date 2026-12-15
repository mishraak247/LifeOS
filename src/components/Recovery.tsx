import { Component, type ReactNode } from 'react'
import { Link } from 'react-router'

export function InvalidLocation({ invalidDate = false }: { invalidDate?: boolean }) {
  return (
    <section className="surface message">
      <h1>{invalidDate ? 'Date unavailable' : 'Page not found'}</h1>
      <p>{invalidDate ? 'Choose a valid calendar date with a four-digit year.' : 'This address doesn’t match a planner view.'}</p>
      <Link className="button" to="/">Return to today</Link>
    </section>
  )
}

export class Recovery extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  override render() {
    if (!this.state.failed) return this.props.children
    return (
      <main className="frame surface message" role="alert">
        <h1>LifeOS couldn’t open this view</h1>
        <p>Try reloading your planner.</p>
        <button className="button" onClick={() => window.location.reload()}>Reload</button>
      </main>
    )
  }
}
