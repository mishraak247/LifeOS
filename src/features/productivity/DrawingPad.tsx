import { useRef, useState, type PointerEvent } from 'react'
import { usePlanner } from '../../app/planner'
import type { Note } from '../../db/living'
import type { Drawing, Point, Stroke } from '../../db/productivity'
import { emptyDrawing, eraseAt, strokePath } from './domain'
const palette=['#262522','#536b51','#a25357','#4a709a','#a06d36','#75599a']
export function DrawingPad({note}:{note:Note}) {
  const {write}=usePlanner(),[color,setColor]=useState(palette[0]!),[width,setWidth]=useState(4),[tool,setTool]=useState<'Pen'|'Eraser'>('Pen'),[live,setLive]=useState<Stroke|null>(null),[busy,setBusy]=useState(false),[undo,setUndo]=useState<Drawing[]>([]),[redo,setRedo]=useState<Drawing[]>([])
  const stroke=useRef<Stroke|null>(null),pointer=useRef<number|null>(null),saving=useRef(false)
  const drawing=note.drawing??emptyDrawing()
  async function save(next:Drawing,action:'edit'|'undo'|'redo'='edit') {
    if(saving.current)return
    saving.current=true;setBusy(true)
    const previous=drawing
    const ok=await write(d=>{const row=d.notes.find(n=>n.id===note.id);if(!row||row.trash)throw Error('Note unavailable.');if(JSON.stringify(row.drawing??emptyDrawing())!==JSON.stringify(previous))throw Error('Drawing changed. Retry your edit.');row.drawing=next;row.updated=new Date().toISOString()})
    if(ok){if(action==='edit'){setUndo(v=>[...v.slice(-19),previous]);setRedo([])}else if(action==='undo'){setUndo(v=>v.slice(0,-1));setRedo(v=>[...v.slice(-19),previous])}else{setRedo(v=>v.slice(0,-1));setUndo(v=>[...v.slice(-19),previous])}}
    saving.current=false;setBusy(false)
  }
  function point(e:PointerEvent<SVGSVGElement>):Point {
    const rect=e.currentTarget.getBoundingClientRect()
    return [Math.round(Math.max(0,Math.min(800,(e.clientX-rect.left)*800/rect.width))*10)/10,Math.round(Math.max(0,Math.min(600,(e.clientY-rect.top)*600/rect.height))*10)/10]
  }
  function down(e:PointerEvent<SVGSVGElement>) {
    if(saving.current||pointer.current!==null||e.button!==0)return
    const p=point(e)
    if(tool==='Eraser'){const next=eraseAt(drawing,p);if(next!==drawing)void save(next);return}
    if(drawing.strokes.length>=300)return
    pointer.current=e.pointerId;e.currentTarget.setPointerCapture(e.pointerId)
    stroke.current={id:crypto.randomUUID(),color,width,points:[p]};setLive(stroke.current)
  }
  function move(e:PointerEvent<SVGSVGElement>){const s=stroke.current;if(!s||pointer.current!==e.pointerId||s.points.length>=1000)return;const p=point(e),last=s.points.at(-1)!;if(Math.hypot(last[0]-p[0],last[1]-p[1])<1.5)return;stroke.current={...s,points:[...s.points,p]};setLive(stroke.current)}
  function end(e:PointerEvent<SVGSVGElement>,commit:boolean){if(pointer.current!==e.pointerId)return;const s=stroke.current;pointer.current=null;stroke.current=null;setLive(null);if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId);if(s&&commit)void save({...drawing,strokes:[...drawing.strokes,s]})}
  function download(){const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('xmlns','http://www.w3.org/2000/svg');svg.setAttribute('viewBox','0 0 800 600');svg.setAttribute('width','800');svg.setAttribute('height','600');const add=(tag:string,attrs:Record<string,string>)=>{const node=document.createElementNS(svg.namespaceURI,tag);for(const [k,v] of Object.entries(attrs))node.setAttribute(k,v);svg.append(node)};add('rect',{width:'800',height:'600',fill:'#fffdf8'});if(drawing.paper!=='Blank'){for(let y=32;y<600;y+=32)add('line',{x1:'0',x2:'800',y1:String(y),y2:String(y),stroke:'#e5dcd0'});if(drawing.paper==='Grid')for(let x=32;x<800;x+=32)add('line',{y1:'0',y2:'600',x1:String(x),x2:String(x),stroke:'#e5dcd0'})}for(const s of drawing.strokes)add('path',{d:strokePath(s),fill:'none',stroke:s.color,'stroke-width':String(s.width),'stroke-linecap':'round','stroke-linejoin':'round'});const url=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)],{type:'image/svg+xml'}));const a=document.createElement('a');a.href=url;a.download='LifeOS-drawing-'+note.id+'.svg';a.click();window.setTimeout(()=>URL.revokeObjectURL(url),30000)}
  return <div className="drawing-editor"><div className="flow drawing-toolbar"><button className={'button '+(tool==='Pen'?'dark':'')} disabled={busy||!!live} onClick={()=>setTool('Pen')}>Pen</button><button className={'button '+(tool==='Eraser'?'dark':'')} disabled={busy||!!live} onClick={()=>setTool('Eraser')}>Eraser</button><label>Ink <input type="color" aria-label="Ink color" value={color} onChange={e=>setColor(e.target.value)} disabled={busy||!!live}/></label><label>Width <input type="range" aria-label="Pen width" min={1} max={24} value={width} onChange={e=>setWidth(e.target.valueAsNumber)} disabled={busy||!!live}/></label><label>Paper <select value={drawing.paper} disabled={busy||!!live} onChange={e=>void save({...drawing,paper:e.target.value as Drawing['paper']})}>{['Blank','Lined','Grid'].map(p=><option key={p}>{p}</option>)}</select></label></div><div className="flow"><button className="button" disabled={busy||!!live||!undo.length} onClick={()=>void save(undo.at(-1)!,'undo')}>Undo drawing</button><button className="button" disabled={busy||!!live||!redo.length} onClick={()=>void save(redo.at(-1)!,'redo')}>Redo drawing</button><button className="button" disabled={busy||!!live||!drawing.strokes.length} onClick={()=>{if(confirm('Clear all strokes on this page?'))void save({...drawing,strokes:[]})}}>Clear strokes</button><button className="button" disabled={busy||!!live} onClick={download}>Download SVG</button></div><svg className="drawing-paper" viewBox="0 0 800 600" role="img" aria-label="Drawing canvas" onPointerDown={down} onPointerMove={move} onPointerUp={e=>end(e,true)} onPointerCancel={e=>end(e,false)} onLostPointerCapture={e=>end(e,false)}><rect width="800" height="600" fill="#fffdf8"/>{drawing.paper!=='Blank'&&Array.from({length:18},(_,i)=><line key={'y'+i} x1={0} x2={800} y1={(i+1)*32} y2={(i+1)*32} stroke="#e5dcd0"/>)}{drawing.paper==='Grid'&&Array.from({length:24},(_,i)=><line key={'x'+i} y1={0} y2={600} x1={(i+1)*32} x2={(i+1)*32} stroke="#e5dcd0"/>)}{[...drawing.strokes,...(live?[live]:[])].map(s=><path key={s.id} d={strokePath(s)} fill="none" stroke={s.color} strokeWidth={s.width} strokeLinecap="round" strokeLinejoin="round"/>)}</svg><small role="status">{busy?'Saving drawing…':drawing.strokes.length>=300?'Drawing is full (300 strokes). Erase strokes or create another note.':`${drawing.strokes.length}/300 strokes · click a stroke with Eraser to remove it`}</small><p className="hint">Drawing is pointer-based. Undo, clear, color and paper controls are keyboard accessible. Strokes are saved on release; an interrupted stroke is not saved.</p></div>
}
