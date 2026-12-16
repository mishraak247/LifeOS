import { PaperPresets } from './PaperPresets'
import { DecorationArt } from './Decorations'
import { StickerPicker } from './StickerPicker'
import { TextPicker, type NewBoardText } from './TextPicker'
import { textPresets } from './text-styles'
import { decorationKeys, decorations, isDecoration, type Decoration } from './decorations-catalog'
import { moveToTrash } from '../../db/trash'
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import { ChevronLeft } from 'lucide-react'
import { Link, useSearchParams } from 'react-router'
import { usePlanner } from '../../app/planner'
import { compress, encode } from '../../db/assets'
import type { Asset } from '../../db/living'
import { BOARD_WIDTH, BOARD_HEIGHT, angle, clamp, copySelection, duplicateBoard, expandedSelection, pruneGroups, setGrouping, transformGroup, moveLayer, moveSelection, newBoard, newLayer, reorder, resizeLayer, stickers, wrapText, type Board, type Layer, type Kind } from './domain'

type Snapshot = { board: Board; assets: Asset[] }
type Drag = { layer: Layer; layers: Layer[]; ids: string[]; boardId: string; start: { x: number; y: number }; mode: 'move' | 'resize'; pointer: number }
const customSticker = 'lifeos:custom-sticker'
const label = (l: Layer) => l.kind === 'photo' ? l.text === customSticker ? 'Custom sticker' : 'Photo' : l.kind === 'text' || l.kind === 'note' ? l.text.slice(0, 35) || l.kind : l.kind === 'sticker' && isDecoration(l.text) ? decorations[l.text].title : l.kind
const colors = ['#efe8da', '#f9f5ed', '#d9e6d5', '#e7d4d5', '#dbe4ec', '#e7deed', '#f4dfa4', '#b8c9a3']
function Photo({ asset, w, h, decal }: { asset: Asset | undefined; w: number; h: number; decal: boolean }) {
  const ref = useRef<SVGImageElement>(null)
  useEffect(() => {
    const node = ref.current
    if (!node || !asset) return
    const url = URL.createObjectURL(asset.blob)
    node.setAttribute('href', url)
    return () => { node.removeAttribute('href'); URL.revokeObjectURL(url) }
  }, [asset])
  if (decal) return <image ref={ref} data-asset={asset?.id} data-custom-sticker="true" width={w} height={h} preserveAspectRatio="xMidYMid meet"/>
  return <><rect width={w} height={h} rx={2} fill="#fffdf7" stroke="#d8cec0"/><image ref={ref} data-asset={asset?.id} x={8} y={8} width={Math.max(1,w-16)} height={Math.max(1,h-24)} preserveAspectRatio="xMidYMid slice"/></>
}
const materials = {
  tape: [['', 'Classic'], ['stripe', 'Diagonal stripe'], ['dots', 'Polka dots'], ['linen', 'Linen washi']],
  pin: [['', 'Pushpin'], ['tack', 'Round tack'], ['diamond', 'Diamond']],
} as const
const frames = [
  ['default', 'Light gray (theme default)', undefined],
  ['sand', 'Warm sand', '#c5ac8c'],
  ['sage', 'Soft sage', '#96aa98'],
  ['rose', 'Dusty rose', '#cfa5a1'],
  ['charcoal', 'Charcoal', '#484545'],
  ['none', 'No visible frame', 'transparent'],
] as const
const frameKey = (id: string) => 'lifeos:vision-frame:' + id
function readFrame(id: string | undefined) {
  try { return id ? frames.find(([value]) => value === localStorage.getItem(frameKey(id))) ?? frames[0] : frames[0] }
  catch { return frames[0] }
}
function materialStyle(kind: keyof typeof materials, style: string) {
  return materials[kind].some(([value]) => value === style) ? style : ''
}
function Artwork({ layer: l, assets }: { layer: Layer; assets: Asset[] }) {
  const w = l.width, h = l.height
  if (l.kind === 'photo') return <Photo asset={assets.find(a=>a.id===l.asset)} w={w} h={h} decal={l.text===customSticker}/>
  if (l.kind === 'tape' && materialStyle('tape', l.text)) {
    const id = 'tape-pattern-' + l.id
    return <g data-material-style={l.text}><defs><pattern id={id} width={12} height={12} patternUnits="userSpaceOnUse">
      {l.text === 'dots' ? <circle cx={6} cy={6} r={2} fill="#fff" opacity=".65"/> :
        l.text === 'linen' ? <><path d="M0 2h12M0 8h12" stroke="#fff" opacity=".5"/><path d="M4 0v12M10 0v12" stroke="#fff" opacity=".26"/></> :
        <path d="M-3 3L3 -3M0 12L12 0M9 15L15 9" stroke="#fff" strokeWidth={3} opacity=".44"/>}
    </pattern></defs><rect width={w} height={h} rx={2} fill={l.color} opacity=".85"/>
    <rect width={w} height={h} rx={2} fill={'url(#'+id+')'}/></g>
  }
  if (l.kind === 'pin' && materialStyle('pin', l.text)) {
    return <g data-material-style={l.text}><ellipse cx={w*.52} cy={h*.56} rx={w*.32} ry={h*.31} fill="#453a31" opacity=".24"/>
      {l.text === 'tack' ? <ellipse cx={w*.47} cy={h*.47} rx={w*.32} ry={h*.31} fill={l.color}/> :
        <path d={`M${w*.47} ${h*.12}L${w*.82} ${h*.47} ${w*.47} ${h*.82} ${w*.12} ${h*.47}Z`} fill={l.color}/>}
      <ellipse cx={w*.43} cy={h*.34} rx={w*.12} ry={h*.05} fill="#fff" opacity=".6"/></g>
  }
  if (l.kind === 'tape') return <><rect width={w} height={h} fill={l.color} opacity=".78" rx={2}/><path d={`M0 ${h*.2}H${w}M0 ${h*.8}H${w}`} stroke="#fff" strokeOpacity=".4" strokeDasharray="4 4"/></>
  if (l.kind === 'pin') return <><path d={`M${w*.6} ${h*.45}L${w*.8} ${h*.92}`} stroke="#70645a" strokeWidth={Math.max(2,w*.06)} strokeLinecap="round"/><ellipse cx={w*.45} cy={h*.35} rx={w*.34} ry={h*.27} fill={l.color}/><ellipse cx={w*.35} cy={h*.26} rx={w*.11} ry={h*.07} fill="#fff" opacity=".45"/></>
  if (l.kind === 'sticker' && isDecoration(l.text)) return <DecorationArt layer={l} decoration={l.text}/>
  if (l.kind === 'sticker') return <text x={w/2} y={h/2} textAnchor="middle" dominantBaseline="central" fontSize={Math.min(w,h)*.84} fill={l.color}>{l.text}</text>
  const fontSize = l.kind === 'note' ? Math.max(12, Math.min(26,w/8)) : Math.max(12, Math.min(48,h/2.5,w/5))
  const padding = l.kind === 'note' ? 12 : 6
  const lines = wrapText(l.text, Math.max(1,(w-padding*2)/(fontSize*.7)), Math.max(1,Math.floor((h-padding*2)/(fontSize*1.28))))
  return <>{l.kind==='note' && <><rect x={3} y={5} width={w} height={h} fill="#42392f" opacity=".12" rx={3}/><rect width={w} height={h} fill={l.color} rx={3}/></>}<svg width={w} height={h} overflow="hidden"><text x={padding} y={padding+fontSize} fill={l.kind==='note'?'#322e29':l.color} fontFamily="system-ui, sans-serif" fontWeight={l.kind==='text'?600:400} fontSize={fontSize}>{lines.map((line,i)=><tspan key={i} x={padding} dy={i===0?0:fontSize*1.28}>{line}</tspan>)}</text></svg></>
}
async function exportPNG(svg: SVGSVGElement, board: Board, assets: Asset[]) {
  const copy = svg.cloneNode(true) as SVGSVGElement
  copy.querySelectorAll('[data-editor]').forEach(n=>n.remove())
  copy.setAttribute('width', String(BOARD_WIDTH)); copy.setAttribute('height',String(BOARD_HEIGHT))
  copy.removeAttribute('style'); copy.removeAttribute('class')
  for (const img of copy.querySelectorAll('image')) {
    const asset = assets.find(a=>a.id===img.getAttribute('data-asset'))
    if (!asset) throw Error('A board image is unavailable.')
    img.setAttribute('href',await encode(asset.blob)); img.removeAttribute('data-asset')
  }
  const xml = new XMLSerializer().serializeToString(copy)
  const url = URL.createObjectURL(new Blob([xml], {type:'image/svg+xml;charset=utf-8'}))
  try {
    const image = new Image(); image.src=url; await image.decode()
    const canvas=document.createElement('canvas'); canvas.width=BOARD_WIDTH; canvas.height=BOARD_HEIGHT
    const ctx=canvas.getContext('2d'); if (!ctx) throw Error('Canvas unavailable.')
    ctx.drawImage(image,0,0)
    const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('PNG export failed.')),'image/png'))
    const download=URL.createObjectURL(blob); const a=document.createElement('a'); a.href=download; a.download=(board.title.replace(/[\\/:*?"<>|]/g,'-').slice(0,100)||'vision-board')+'.png'; a.click(); setTimeout(()=>URL.revokeObjectURL(download),30000)
  } finally { URL.revokeObjectURL(url) }
}
export function VisionBoard() {
  const {state,write,setError,error}=usePlanner()
  const [params,setParams]=useSearchParams()
  const board=state.visionBoards.find(b=>b.id===params.get('board'))??state.visionBoards[0]
  const [selected,setSelected]=useState(''),[zoom,setZoom]=useState(60),[pan,setPan]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[preview,setPreview]=useState<Layer[]|null>(null)
  const [batch,setBatch]=useState<string[]>([])
  const [inspectorOpen,setInspectorOpen]=useState(false)
  const [textPicker,setTextPicker]=useState(false)
  const [stickerPicker,setStickerPicker]=useState(false)
  const [fitting,setFitting]=useState(true)
  const viewport=useRef<HTMLDivElement>(null)
  const boardId=board?.id
  const [frameStatus,setFrameStatus] = useState('')
  const [,refreshFrame] = useState(0)
  const frame = readFrame(boardId)
  function changeFrame(value: string) {
    if (!boardId || !frames.some(([option]) => option === value)) return
    try {
      if (value === 'default') localStorage.removeItem(frameKey(boardId))
      else localStorage.setItem(frameKey(boardId), value)
      setFrameStatus('')
      refreshFrame(revision => revision + 1)
    } catch { setFrameStatus('Could not save the frame preference on this browser.') }
  }
  useEffect(()=>{
    const view=viewport.current
    if(!fitting||!boardId||!view)return
    const fit=()=>{
      const style=getComputedStyle(view)
      const innerWidth=view.clientWidth-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight)
      const innerHeight=view.clientHeight-parseFloat(style.paddingTop)-parseFloat(style.paddingBottom)
      setZoom(clamp(Math.floor(100*Math.min(innerWidth/BOARD_WIDTH,innerHeight/BOARD_HEIGHT)),20,150))
    }
    fit()
    if (typeof ResizeObserver !== 'function') {
      window.addEventListener('resize',fit)
      return()=>window.removeEventListener('resize',fit)
    }
    const observer=new ResizeObserver(fit)
    observer.observe(view)
    return()=>observer.disconnect()
  },[fitting,boardId])
  const [past,setPast]=useState<Snapshot[]>([]),[future,setFuture]=useState<Snapshot[]>([])
  const svg=useRef<SVGSVGElement>(null),upload=useRef<HTMLInputElement>(null),drag=useRef<Drag|null>(null),locked=useRef(false),live=useRef<Layer[]|null>(null)
  const layer=board?.layers.find(l=>l.id===selected)
  function snapshot(b: Board): Snapshot { const ids=new Set(b.layers.flatMap(l=>l.asset?[l.asset]:[])); return {board:b,assets:state.assets.filter(a=>ids.has(a.id))} }
  async function run(action:()=>Promise<boolean>) {
    if(locked.current) return false
    locked.current=true;setBusy(true);setMessage('');setError('')
    try { const ok=await action(); if(ok)setMessage('Saved locally.'); return ok }
    catch(e){setError(e instanceof Error?e.message:'Could not save vision board.');return false}
    finally{locked.current=false;setBusy(false)}
  }
  async function replace(next: Board, added: Asset[]=[], record=true) {
    if(!board)return false
    const old=snapshot(board)
    const ok=await run(()=>write(s=>{const i=s.visionBoards.findIndex(b=>b.id===next.id);if(i<0)throw Error('Board no longer exists.');if(JSON.stringify(s.visionBoards[i])!==JSON.stringify(board))throw Error('Board changed. Try again.');s.visionBoards[i]=pruneGroups(next);for(const a of added)if(!s.assets.some(x=>x.id===a.id))s.assets.push(a)}))
    if(ok&&record){setPast(p=>[...p.slice(-19),old]);setFuture([])}
    return ok
  }
  function selectBoard(id:string){setBatch([]);setSelected('');setPast([]);setFuture([]);setParams({board:id})}
  async function create(copy=false){const next=copy&&board?duplicateBoard(board):newBoard('Vision board '+(state.visionBoards.length+1));if(await run(()=>write(s=>{s.visionBoards.push(next)})))selectBoard(next.id)}
  async function removeBoard(){if(!board||!window.confirm('Move this board and its layers to Trash for 30 days?'))return;const next=state.visionBoards.find(b=>b.id!==board.id);if(await run(()=>write(s=>moveToTrash(s,{kind:'vision-board',id:board.id},crypto.randomUUID())))){selectBoard(next?.id??'');setMessage('Board moved to Trash.')}}
  async function add(kind:Kind,asset?:Asset,decoration?:Decoration,symbol?:string,textStyle?:NewBoardText){
    if(!board||board.layers.length>=250)return false
    const base=newLayer(kind,board.layers.length,asset?.id)
    const style=decoration?decorations[decoration]:undefined
    const next=textStyle&&kind==='text'?{...base,...textStyle}:symbol===customSticker&&kind==='photo'?{...base,width:120,height:120,text:customSticker}:style?{...base,color:style.color,width:style.width,height:style.height,text:decoration!}:symbol&&kind==='sticker'?{...base,text:symbol}:base
    if(!await replace({...board,layers:[...board.layers,next]},asset?[asset]:[]))return false
    setBatch([]);setSelected(next.id);return true
  }
  async function image(file:File,decal=false){if(!board||locked.current)return; // Hold the lock during decoding so concurrent edits cannot invalidate the target.
    locked.current=true;setBusy(true);setError('');let asset:Asset
    try{asset=await compress(file)}catch{setError('Choose a valid JPEG, PNG or WebP image under 10 MB.');return}finally{locked.current=false;setBusy(false)}
    await add('photo',asset,undefined,decal?customSticker:undefined)
  }
  function patch(next:Layer){if(board)void replace({...board,layers:board.layers.map(l=>l.id===next.id?next:l)})}
  async function undo(redo=false){if(!board)return;const stack=redo?future:past, entry=stack.at(-1);if(!entry||entry.board.id!==board.id)return;const old=snapshot(board);if(await replace(entry.board,entry.assets,false)){if(redo){setFuture(f=>f.slice(0,-1));setPast(p=>[...p.slice(-19),old])}else{setPast(p=>p.slice(0,-1));setFuture(f=>[...f.slice(-19),old])}setSelected('');setBatch([])}}
  function point(e:ReactPointerEvent<SVGSVGElement>){const matrix=svg.current?.getScreenCTM();return matrix?new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix.inverse()):{x:0,y:0}}
  function selectObject(id:string) {
    if(!board)return
    const ids=expandedSelection(board,[id])
    setSelected(ids.length===1?id:'');setBatch(ids.length>1?ids:[])
  }
  function down(e:ReactPointerEvent<SVGSVGElement>){
    if(busy||locked.current||drag.current||!e.isPrimary||pan||e.button!==0||!board)return
    const target=e.target as Element,id=target.closest('[data-layer]')?.getAttribute('data-layer'),item=board.layers.find(l=>l.id===id)
    if(!item){setSelected('');setBatch([]);return}
    const ids=expandedSelection(board,[item.id])
    e.preventDefault();e.currentTarget.focus();selectObject(item.id)
    drag.current={layer:item,layers:board.layers,ids,boardId:board.id,start:point(e),mode:ids.length===1&&target.hasAttribute('data-resize')?'resize':'move',pointer:e.pointerId}
    live.current=null
    try { e.currentTarget.setPointerCapture(e.pointerId) }
    catch { drag.current=null;setPreview(null) }
  }
  function moving(e:ReactPointerEvent<SVGSVGElement>){
    const d=drag.current;if(!d||d.pointer!==e.pointerId)return
    const p=point(e),dx=p.x-d.start.x,dy=p.y-d.start.y
    const next=d.mode==='move'?moveSelection(d.layers,d.ids,dx,dy).filter(l=>d.ids.includes(l.id)):[resizeLayer(d.layer,dx,dy)]
    live.current=next;setPreview(next)
  }
  function end(e:ReactPointerEvent<SVGSVGElement>,cancel=false){
    const d=drag.current;if(!d||d.pointer!==e.pointerId)return
    drag.current=null;const next=live.current;live.current=null;setPreview(null)
    if(!cancel&&next&&board?.id===d.boardId&&board.layers===d.layers){
      const map=new Map(next.map(l=>[l.id,l]))
      if(next.some(l=>JSON.stringify(l)!==JSON.stringify(d.layers.find(x=>x.id===l.id))))void replace({...board,layers:board.layers.map(l=>map.get(l.id)??l)})
    }
  }
  const batchIds=board?expandedSelection(board,batch):[]
  const groupingCount=board?.groups?.filter(g=>g.layerIds.some(id=>batchIds.includes(id))).length??0
  const selectedGroup=groupingCount===1?board?.groups?.find(g=>g.layerIds.length===batchIds.length&&g.layerIds.every(id=>batchIds.includes(id))):undefined
  const isOneGroup=!!selectedGroup
  function applyGroupTransform(scale:number,degrees:number){
    if(!board||!selectedGroup||locked.current||drag.current)return
    try{void replace(transformGroup(board,selectedGroup.id,scale,degrees))}
    catch(e){setMessage('');setError(e instanceof Error?e.message:'Could not transform the group.')}
  }
  function toggleBatch(id:string,enabled:boolean){
    if(!board)return
    const group=new Set(expandedSelection(board,[id]))
    setSelected('');setBatch(enabled?[...new Set([...batchIds,...group])]:batchIds.filter(id=>!group.has(id)))
  }
  function shiftBatch(dx:number,dy:number,ids=batchIds){
    if(board&&ids.length&&!locked.current&&!drag.current){
      const layers=moveSelection(board.layers,ids,dx,dy)
      if(layers.some((l,i)=>l.x!==board.layers[i]?.x||l.y!==board.layers[i]?.y))void replace({...board,layers})
    }
  }
  function nudge(e:ReactKeyboardEvent<SVGSVGElement>){
    if(!board||busy||pan||e.altKey||e.ctrlKey||e.metaKey)return
    const d=({ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]} as Record<string,number[]>)[e.key]
    const ids=expandedSelection(board,batchIds.length?batchIds:selected?[selected]:[])
    if(d&&ids.length){e.preventDefault();const n=e.shiftKey?20:1;shiftBatch(d[0]!*n,d[1]!*n,ids)}
  }
  async function duplicateBatch(){
    if(!board||!batchIds.length||board.layers.length+batchIds.length>250)return
    const next=copySelection(board,board,batchIds)
    if(await replace(next)){setBatch(next.layers.slice(board.layers.length).map(l=>l.id));setSelected('')}
  }
  async function deleteBatch(){if(!board||!batchIds.length||!confirm('Delete selected objects? You can undo while this board is open.'))return;if(await replace({...board,layers:board.layers.filter(l=>!batchIds.includes(l.id))})){setBatch([]);setSelected('')}}
  return <section className="vision-page">
    <div className="vision-heading"><div><h1>Vision board</h1><p>Make space for the life you imagine.</p></div><button className="button dark" disabled={busy} onClick={()=>void create()}>+ New board</button></div>
    {error&&<p className="vision-message" role="alert">{error}</p>}{message&&<p className="vision-message" role="status">{message}</p>}
    {!board?<div className="surface vision-empty"><div className="vision-empty-art" aria-hidden>✦</div><h2>Your future, on one canvas.</h2><p>Collect photographs, intentions and little reminders of what matters to you.</p><button className="button dark" disabled={busy} onClick={()=>void create()}>Create a vision board</button></div>:<>
      <div className="surface vision-boardbar"><Link className="button vision-notebook-link" to="/notebook" aria-label="Back to Notebook"><ChevronLeft size={16} aria-hidden="true"/>Notebook</Link><label>Board <select value={board.id} disabled={busy} onChange={e=>selectBoard(e.target.value)}>{state.visionBoards.map(b=><option key={b.id} value={b.id}>{b.title}</option>)}</select></label><label>Title <input key={board.id+board.title} defaultValue={board.title} maxLength={160} disabled={busy} onBlur={e=>{const title=e.target.value.trim();if(title&&title!==board.title)void replace({...board,title});else e.target.value=board.title}}/></label><button className="button" disabled={busy} onClick={()=>void create(true)}>Duplicate</button><button className="button" disabled={busy} onClick={()=>void removeBoard()}>Delete board</button></div>
      <div className="surface vision-toolbar" aria-label="Canvas tools">
        <button className="button dark" disabled={busy} onClick={()=>upload.current?.click()}>＋ Photo</button><input ref={upload} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(f)void image(f)}}/>
        {(['text','note','sticker','tape','pin'] as const).map(k=><button className="button" key={k} disabled={busy} onClick={()=>void add(k)}>{k==='note'?'Sticky note':k[0]!.toUpperCase()+k.slice(1)}</button>)}
        <button type="button" className="button" disabled={busy||board.layers.length>=250} onClick={()=>setTextPicker(true)}>Text styles</button>
        {textPicker&&<TextPicker onClose={()=>setTextPicker(false)} onChoose={value=>add('text',undefined,undefined,undefined,value)}/>}
        <label className="button vision-sticker-upload">
          Upload sticker<input aria-label="Upload sticker" type="file" accept="image/jpeg,image/png,image/webp" disabled={busy||board.layers.length>=250} onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file)void image(file,true)}}/>
        </label>
        <button type="button" className="button" disabled={busy||board.layers.length>=250} onClick={()=>setStickerPicker(true)}>Browse stickers</button>
        {stickerPicker&&<StickerPicker onClose={()=>setStickerPicker(false)} onChoose={value=>isDecoration(value)?add('sticker',undefined,value):add('sticker',undefined,undefined,value)}/>}
        <details className="vision-decoration-menu">
          <summary className="button">Decorations</summary>
          <div role="group" aria-label="Board decorations" className="surface vision-decoration-options">
            {decorationKeys.map(key => <button className="button" key={key} type="button" disabled={busy}
              onClick={() => void add('sticker', undefined, key)}>{decorations[key].title}</button>)}
          </div>
        </details>
        <span className="vision-divider"/><button className="button" disabled={busy||!past.length} onClick={()=>void undo()}>Undo</button><button className="button" disabled={busy||!future.length} onClick={()=>void undo(true)}>Redo</button><button className="button" disabled={busy||!!preview} onClick={()=>{if(svg.current)void run(async()=>{await exportPNG(svg.current!,board,state.assets);setMessage('PNG export requested.');return false})}}>Download PNG</button>
      <button className="button" type="button" aria-expanded={inspectorOpen} aria-controls="vision-inspector" onClick={()=>setInspectorOpen(v=>!v)}>Layers and board style</button>
      </div>
      <div className={'vision-workspace'+(inspectorOpen?'':' vision-canvas-only')}><div className="surface vision-canvas-panel"><div className="vision-canvas-top"><span>1200 × 800 · {board.layers.length} objects</span><label>Zoom <input type="range" min="20" max="150" step="1" value={zoom} onChange={e=>{setFitting(false);setZoom(Number(e.target.value))}}/>{zoom}%</label><button className="button" onClick={()=>setFitting(true)}>Fit</button><button className="button" aria-pressed={pan} onClick={()=>setPan(p=>!p)}>{pan?'Pan on':'Pan off'}</button></div><div ref={viewport} className="vision-viewport" style={{borderColor:frame[2]}}><svg ref={svg} className={'vision-canvas'+(pan?' vision-pan':'')} xmlns="http://www.w3.org/2000/svg" width={BOARD_WIDTH*zoom/100} height={BOARD_HEIGHT*zoom/100} viewBox={`0 0 ${BOARD_WIDTH} ${BOARD_HEIGHT}`} tabIndex={0} onKeyDown={nudge} onPointerDown={down} onPointerMove={moving} onPointerUp={e=>end(e)} onPointerCancel={e=>end(e,true)} onLostPointerCapture={e=>end(e,true)} aria-label="Vision board canvas" role="group">
        <defs><pattern id="vision-dots" width="24" height="24" patternUnits="userSpaceOnUse"><circle cx="12" cy="12" r="1.4" fill="#766d60" opacity=".25"/></pattern><pattern id="vision-grid" width="30" height="30" patternUnits="userSpaceOnUse"><path d="M30 0H0V30" fill="none" stroke="#766d60" opacity=".2"/></pattern></defs>
        <rect width={BOARD_WIDTH} height={BOARD_HEIGHT} fill={board.background}/>{board.pattern!=='plain'&&<rect width={BOARD_WIDTH} height={BOARD_HEIGHT} fill={`url(#vision-${board.pattern})`}/>}
        {board.layers.map(original=>{const l=preview?.find(x=>x.id===original.id)??original;return <g key={l.id} data-layer={l.id} transform={`translate(${l.x} ${l.y}) rotate(${l.rotation})`}><rect width={l.width} height={l.height} fill="transparent"/><Artwork layer={l} assets={state.assets}/></g>})}
        {board.layers.map(l=>preview?.find(x=>x.id===l.id)??l).filter(l=>batchIds.includes(l.id)&&l.id!==selected).map(l=><rect key={'batch-'+l.id} data-editor="true" transform={`translate(${l.x} ${l.y}) rotate(${l.rotation})`} width={l.width} height={l.height} fill="none" stroke="#416eab" strokeDasharray="5 4" strokeWidth={2} pointerEvents="none"/>)}
        {layer&&(()=>{const l=preview?.find(x=>x.id===layer.id)??layer;return <g data-editor="true" data-layer={l.id} transform={`translate(${l.x} ${l.y}) rotate(${l.rotation})`}><rect width={l.width} height={l.height} fill="none" stroke="#416eab" strokeWidth={2} vectorEffect="non-scaling-stroke" pointerEvents="none"/><rect data-resize="true" x={l.width-12} y={l.height-12} width={24} height={24} fill="#fff" stroke="#416eab" strokeWidth={2} style={{cursor:'nwse-resize'}}/></g>})()}
      </svg></div><p className="vision-hint">Drag objects or groups to position them. On the focused canvas, arrow keys nudge and Shift+arrow moves 20 pixels. Drag the selected corner to resize. Open Layers and board style to edit a selected object. Enable Pan to scroll on touch screens.</p></div>
      <aside id="vision-inspector" className="surface vision-inspector" hidden={!inspectorOpen}><h2>Board style</h2><PaperPresets paper={board} disabled={busy} onChoose={paper=>{if(board.background.toLowerCase()!==paper.background||board.pattern!==paper.pattern)void replace({...board,...paper})}}/><div className="vision-swatches">{colors.map(c=><button key={c} aria-label={'Board color '+c} aria-pressed={board.background===c} style={{background:c}} disabled={busy} onClick={()=>void replace({...board,background:c})}/>)}</div><label>Custom background <input type="color" value={board.background} disabled={busy} onChange={e=>void replace({...board,background:e.target.value})}/></label><label>Paper <select value={board.pattern} disabled={busy} onChange={e=>void replace({...board,pattern:e.target.value as Board['pattern']})}><option value="plain">Plain</option><option value="dots">Dots</option><option value="grid">Grid</option></select></label>
      <label>Display frame <select value={frame[0]} onChange={e=>changeFrame(e.target.value)}>{frames.map(([value,title])=><option key={value} value={value}>{title}</option>)}</select></label>
      <p className="hint">Frame appearance is saved in this browser only. It does not change the board, backups, or PNG exports.</p>{frameStatus&&<p role="status">{frameStatus}</p>}
      <h2>Layers <small>front to back</small></h2><div className="vision-actions"><button className="button" disabled={busy||!board.layers.length} onClick={()=>{setBatch(board.layers.map(l=>l.id));setSelected('')}}>Select all</button><button className="button" disabled={!batchIds.length} onClick={()=>setBatch([])}>Clear selection</button></div><p className="hint">Check layers to group, move or duplicate them. Group members select and move together.</p><div className="vision-batch-list">{[...board.layers].reverse().map(l=><label key={l.id}><input type="checkbox" checked={batchIds.includes(l.id)} disabled={busy} onChange={e=>toggleBatch(l.id,e.target.checked)}/>{label(l)}{board.groups?.some(g=>g.layerIds.includes(l.id))?' · grouped':''}</label>)}</div>{batchIds.length>0&&<div className="vision-actions"><span>{batchIds.length} selected{groupingCount>0?' · '+groupingCount+' group(s)':''}</span><button className="button" disabled={busy||batchIds.length<2||isOneGroup} onClick={()=>void replace(setGrouping(board,batchIds))}>Group selected</button><button className="button" disabled={busy||!groupingCount} onClick={()=>void replace(setGrouping(board,batchIds,true))}>Ungroup selected</button>{([['Left',-20,0],['Right',20,0],['Up',0,-20],['Down',0,20]] as const).map(([n,x,y])=><button key={n} className="button" disabled={busy} onClick={()=>shiftBatch(x,y)}>{n}</button>)}<button className="button" disabled={busy||board.layers.length+batchIds.length>250} onClick={()=>void duplicateBatch()}>Duplicate selected</button><button className="button" disabled={busy} onClick={()=>void deleteBatch()}>Delete selected</button></div>}{selectedGroup&&<div className="vision-actions" role="group" aria-label="Group transforms">
        <button className="button" disabled={busy||!!preview} onClick={()=>applyGroupTransform(.9,0)}>Scale down 10%</button>
        <button className="button" disabled={busy||!!preview} onClick={()=>applyGroupTransform(1.1,0)}>Scale up 10%</button>
        <button className="button" disabled={busy||!!preview} onClick={()=>applyGroupTransform(1,-15)}>Rotate left 15°</button>
        <button className="button" disabled={busy||!!preview} onClick={()=>applyGroupTransform(1,15)}>Rotate right 15°</button>
      </div>}<div className="vision-layers">{[...board.layers].reverse().map(l=><button key={l.id} aria-pressed={selected===l.id||batchIds.includes(l.id)} disabled={busy} onClick={()=>selectObject(l.id)}><span>{l.kind}</span>{label(l)}</button>)}{!board.layers.length&&<p>Add a photo or a note to begin.</p>}</div>
      {layer&&<div className="vision-properties" key={layer.id+JSON.stringify(layer)}><h2>Edit {layer.kind}</h2>{(layer.kind==='text'||layer.kind==='note')&&<label>Text<textarea aria-label="Text" defaultValue={layer.text} maxLength={2000} disabled={busy} onBlur={e=>{if(e.target.value!==layer.text)patch({...layer,text:e.target.value})}}/></label>}{layer.kind==='sticker'&&<label>Sticker<select value={layer.text} disabled={busy} onChange={e=>patch({...layer,text:e.target.value})}>{stickers.map(s=><option key={s}>{s}</option>)}{decorationKeys.map(key=><option key={key} value={key}>{decorations[key].title}</option>)}</select></label>}{layer.kind==='text'&&<div className="vision-actions" role="group" aria-label="Text size and color presets">{textPresets.map(({name:title,color,width,height})=><button type="button" className="button" key={title} disabled={busy} onClick={()=>patch({...layer,color,width,height})}>{title}</button>)}</div>}{(layer.kind==='tape'||layer.kind==='pin')&&<label>{layer.kind==='tape'?'Tape style':'Pin style'}<select value={materialStyle(layer.kind,layer.text)} disabled={busy} onChange={e=>patch({...layer,text:e.target.value})}>{materials[layer.kind].map(([value,title])=><option key={title} value={value}>{title}</option>)}</select></label>}{layer.kind!=='photo'&&<label>Color <input type="color" value={layer.color} disabled={busy} onChange={e=>patch({...layer,color:e.target.value})}/></label>}<div className="vision-numbers">{(['x','y','width','height','rotation'] as const).map(k=><label key={k}>{k==='rotation'?'Rotation (°)':k}<input type="number" defaultValue={layer[k]} disabled={busy} onBlur={e=>{const n=Number(e.target.value);if(!Number.isFinite(n)||!e.target.value){e.target.value=String(layer[k]);return}const v=k==='rotation'?angle(n):clamp(Math.round(n),k==='width'||k==='height'?24:0,k==='x'?BOARD_WIDTH-20:k==='y'?BOARD_HEIGHT-20:k==='width'?BOARD_WIDTH:BOARD_HEIGHT);if(v!==layer[k])patch({...layer,[k]:v});else e.target.value=String(v)}}/></label>)}</div><div className="vision-actions"><button className="button" disabled={busy} onClick={()=>void replace({...board,layers:reorder(board.layers,layer.id,1)})}>Bring forward</button><button className="button" disabled={busy} onClick={()=>void replace({...board,layers:reorder(board.layers,layer.id,-1)})}>Send back</button><button className="button" disabled={busy} onClick={()=>{const l={...moveLayer(layer,25,25),id:crypto.randomUUID()};void replace({...board,layers:[...board.layers,l]}).then(ok=>{if(ok)setSelected(l.id)})}}>Duplicate object</button><button className="button" disabled={busy} onClick={()=>void replace({...board,layers:board.layers.filter(l=>l.id!==layer.id)}).then(ok=>{if(ok)setSelected('')})}>Delete object</button></div></div>}
      </aside></div>
    </>}
  </section>
}
