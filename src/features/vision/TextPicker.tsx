import { useRef, useState } from 'react'
import { Dialog } from '../../components/Dialog'
import { quickWords, textPresets } from './text-styles'
import type { Layer } from './domain'

export type NewBoardText = Pick<Layer, 'text' | 'color' | 'width' | 'height'>

export function TextPicker({onClose,onChoose}:{onClose:()=>void;onChoose:(value:NewBoardText)=>Promise<boolean>}) {
  const pending = useRef(false)
  const [busy,setBusy] = useState(false)
  const [error,setError] = useState('')
  async function choose(value:NewBoardText) {
    if (pending.current) return
    pending.current=true; setBusy(true);setError('')
    try { if(await onChoose(value)) onClose(); else setError('Could not save this text. Your board is unchanged.') }
    catch { setError('Could not save this text. Try again.') }
    finally { pending.current=false;setBusy(false) }
  }
  return <Dialog title="Board text styles" onDismiss={()=>{if(!pending.current)onClose()}}>
    <p className="hint">Choose a size and color, or start with a short phrase. You can edit the words after adding them.</p>
    <div className="vision-text-previews" role="group" aria-label="Text style previews">
      {textPresets.map(({name,sample,color,width,height})=><button className="button vision-text-preview" type="button" key={name} disabled={busy} aria-label={'Add '+name} onClick={()=>void choose({text:sample,color,width,height})}>
        <span className="vision-text-preview-sample" style={{color,fontSize:Math.max(14,Math.min(25,height*.25))}}>{sample}</span><span>{name}</span>
      </button>)}
    </div>
    <div className="vision-actions" role="group" aria-label="Quick words">
      {quickWords.map(text=><button className="button" type="button" key={text} disabled={busy} onClick={()=>void choose({text,color:'#252225',width:350,height:85})}>{text}</button>)}
    </div>
    {error&&<p role="alert">{error}</p>}
  </Dialog>
}
