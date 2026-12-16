import { useRef, useState } from 'react'
import { Dialog } from '../../components/Dialog'
import { decorationKeys, decorations } from './decorations-catalog'
import { searchStickers, stickerGroups } from './sticker-catalog'

export function StickerPicker({onClose,onChoose}:{onClose:()=>void;onChoose:(value:string)=>Promise<boolean>}) {
  const [query,setQuery]=useState('')
  const [category,setCategory]=useState('All')
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const pending=useRef(false)
  const rows=searchStickers(query,category)
  const ornaments=(category==='All'||category==='Decorations')?decorationKeys.filter(key=>decorations[key].title.toLowerCase().includes(query.trim().toLowerCase())):[]
  async function select(value:string) {
    if(pending.current)return
    pending.current=true;setBusy(true);setError('')
    try { if(await onChoose(value))onClose();else setError('Could not save this sticker. Your board is unchanged.') }
    catch { setError('Could not save this sticker. Try again.') }
    finally { pending.current=false;setBusy(false) }
  }
  return <Dialog title="Stickers" onDismiss={()=>{if(!pending.current)onClose()}}>
    <div className="sticker-picker">
      <label>Search stickers<input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Try flower or travel" /></label>
      <div className="sticker-categories" role="group" aria-label="Sticker categories">
        {['All',...Object.keys(stickerGroups),'Decorations'].map(name=><button type="button" key={name} className="button" aria-pressed={category===name} onClick={()=>setCategory(name)}>{name}</button>)}
      </div>
      <div className="sticker-grid">
        {rows.map(row=><button type="button" key={row.value} disabled={busy} aria-label={'Add '+row.label+' sticker'} title={row.label} onClick={()=>void select(row.value)}>{row.value}</button>)}
      </div>
      {!!ornaments.length&&<div className="sticker-ornaments">{ornaments.map(key=><button type="button" className="button" key={key} disabled={busy} onClick={()=>void select(key)}>{decorations[key].title}</button>)}</div>}
      {!rows.length&&!ornaments.length&&<p>No matching stickers.</p>}
      <p className="hint">Symbols are stored on your board; emoji appearance can vary by device.</p>
      {error&&<p role="alert">{error}</p>}
    </div>
  </Dialog>
}
