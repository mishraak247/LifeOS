import { usePlanner } from '../../app/planner'
import { scheduled } from '../../db/schema'
import { dayKey, formatDate, weekOf } from '../../lib/date'
import { checkHabit } from '../modules'
export function HabitMatrix({selected,today}:{selected:Date;today:Date}) {
 const {state,write}=usePlanner(),days=weekOf(selected,{Monday:1,Sunday:0,Saturday:6}[state.settings.weekStart]),habits=state.habits.filter(h=>!h.archived&&h.kind==='Habit')
 if(!habits.length)return null
 return <section className="surface panel health-matrix"><h2>Weekly habit check-in</h2><p className="hint">Select a scheduled day to record or reopen completion. Future and rest days are disabled.</p><div className="health-table-scroll"><table><thead><tr><th scope="col">Habit</th>{days.map(d=><th scope="col" key={dayKey(d)}>{formatDate(d,{weekday:'short'})}<br/>{d.getDate()}</th>)}</tr></thead><tbody>{habits.map(h=><tr key={h.id}><th scope="row">{h.title}</th>{days.map(d=>{const date=dayKey(d),on=scheduled(h,date),done=state.checks.some(c=>c.habitId===h.id&&c.date===date&&c.done),future=date>dayKey(today);return <td key={date}><button className="habit-cell" disabled={!on||future} aria-label={`${h.title}, ${date}, ${done?'complete':future?'future':on?'incomplete':'not scheduled'}`} aria-pressed={done} onClick={()=>void write(s=>checkHabit(s,h.id,date))}>{done?'✓':!on?'—':future?'·':'○'}</button></td>})}</tr>)}</tbody></table></div></section>
}
