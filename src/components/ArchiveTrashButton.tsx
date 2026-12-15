import { usePlanner } from '../app/planner'
import { moveToTrash } from '../db/trash'
import type { ArchivedKind } from '../db/trash-archived'

/** Archive remains the reversible, non-expiring default; Trash is an explicit second action. */
export function ArchiveTrashButton({kind,id,title}:{kind:ArchivedKind;id:string;title:string}) {
  const {write}=usePlanner()
  return <button className="text-button danger" aria-label={'Move '+title+' to Trash'} onClick={()=>{
    if (!confirm('Move this archived record and its owned history to Trash? Restore it from Settings within 30 days.')) return
    const entry=crypto.randomUUID()
    void write(s=>moveToTrash(s,{kind,id},entry),entry)
  }}>Move to Trash</button>
}
