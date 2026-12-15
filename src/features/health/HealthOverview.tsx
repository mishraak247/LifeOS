import { Link } from 'react-router'
import { usePlanner } from '../../app/planner'
import { supplementScheduled, trackerDay, workoutProgress } from './domain'
export function HealthOverview({date}:{date:string}) {
 const {state}=usePlanner(), trackers=state.advancedTrackers.filter(t=>!t.archived), supplements=state.supplements.filter(s=>supplementScheduled(s,date)),workouts=state.workoutSessions.filter(s=>s.date===date)
 if(!trackers.length&&!supplements.length&&!workouts.length)return null
 return <section className="health-overview" aria-label="Health overview">{!!trackers.length&&<Link className="surface" to={'/trackers?date='+date}><span>Numeric trackers</span><strong>{trackers.filter(t=>{const l=trackerDay(t,date);return l.value>=l.target}).length}/{trackers.length}</strong><small>Daily targets reached</small></Link>}{!!supplements.length&&<Link className="surface" to={'/supplements?date='+date}><span>Supplements</span><strong>{supplements.filter(s=>s.logs.some(l=>l.date===date)).length}/{supplements.length}</strong><small>Entries recorded</small></Link>}{!!workouts.length&&<Link className="surface" to={'/fitness?date='+date}><span>Fitness</span><strong>{workouts.filter(s=>workoutProgress(s).done===workoutProgress(s).total).length}/{workouts.length}</strong><small>Sessions completed</small></Link>}</section>
}
