import { Link } from 'react-router'
import { usePlanner } from '../../app/planner'
import { healthProgressItems } from './progress'

const cards = [
  { category: 'Trackers', title: 'Numeric trackers', route: 'trackers', detail: 'Daily targets reached' },
  { category: 'Supplements', title: 'Supplements', route: 'supplements', detail: 'Entries recorded' },
  { category: 'Fitness', title: 'Fitness', route: 'fitness', detail: 'Sessions completed' },
] as const

export function HealthOverview({date}:{date:string}) {
  const {state} = usePlanner()
  const items = healthProgressItems(state, date)
  if (!items.length) return null
  return <section className="health-overview" aria-label="Health overview">
    {cards.map(card => {
      const rows = items.filter(item => item.category === card.category)
      return rows.length ? <Link key={card.category} className="surface" to={'/'+card.route+'?date='+date}>
        <span>{card.title}</span><strong>{rows.filter(row => row.completed).length}/{rows.length}</strong><small>{card.detail}</small>
      </Link> : null
    })}
  </section>
}
