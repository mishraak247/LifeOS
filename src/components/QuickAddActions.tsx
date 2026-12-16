import { useEffect, useRef } from 'react'
import { Bell, CalendarDays, CheckSquare, CircleDollarSign, Heart, NotebookPen, Repeat, ShoppingCart, ChartNoAxesColumnIncreasing } from 'lucide-react'
import { Link } from 'react-router'

const actions = [
  {label:'Reminder', key:'R', icon:Bell, path:'/reminders', query:'new=1'},
  {label:'Event', key:'E', icon:CalendarDays, path:'/calendar', query:'new=1'},
  {label:'Expense', key:'X', icon:CircleDollarSign, path:'/money', query:'quick=expense'},
  {label:'Note', key:'N', icon:NotebookPen, path:'/notebook', query:'quick=note'},
  {label:'Grocery', key:'G', icon:ShoppingCart, path:'/groceries', query:'quick=grocery'},
  {label:'Habit', key:'H', icon:Repeat, path:'/habits', query:'new=1'},
  {label:'Routine', key:'U', icon:Heart, path:'/care', query:'new=1'},
  {label:'Tracker', key:'K', icon:ChartNoAxesColumnIncreasing, path:'/trackers', query:'new=1'},
] as const

/** Shortcuts exist only while Quick Add is open and never intercept typed input. */
export function QuickAddActions({date,onClose,onTask}:{date:string;onClose:()=>void;onTask:()=>void}) {
  const root=useRef<HTMLDivElement>(null)
  useEffect(()=>{
    function keydown(event:KeyboardEvent) {
      const menu=root.current, dialog=menu?.closest('dialog')
      if (!menu || !dialog?.open || !dialog.contains(document.activeElement) ||
          event.defaultPrevented || event.repeat || event.isComposing ||
          event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
          (event.target instanceof Element && event.target.closest('input,textarea,select,[contenteditable]:not([contenteditable="false"])'))) return
      const action=Array.from(menu.querySelectorAll<HTMLElement>('[data-capture-key]')).find(node=>node.dataset.captureKey===event.key.toUpperCase())
      if(action){event.preventDefault();action.click()}
    }
    window.addEventListener('keydown',keydown)
    return()=>window.removeEventListener('keydown',keydown)
  },[])
  return <div className="quick-add-actions" ref={root}>
    <button type="button" className="quick-add-action" onClick={onTask} data-capture-key="T" aria-keyshortcuts="T">
      <CheckSquare aria-hidden="true"/><span>Task</span><kbd aria-hidden="true">T</kbd>
    </button>
    {actions.map(({label,key,icon:Icon,path,query})=><Link key={label}
      className="quick-add-action" to={path+'?'+query+'&date='+encodeURIComponent(date)}
      onClick={onClose} data-capture-key={key} aria-keyshortcuts={key}>
      <Icon aria-hidden="true"/><span>{label}</span><kbd aria-hidden="true">{key}</kbd>
    </Link>)}
  </div>
}
