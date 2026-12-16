import type { Board } from './domain'

type Paper = Pick<Board, 'background' | 'pattern'>
const papers = [
  {name:'Warm ivory', background:'#f9f5ed', pattern:'plain'},
  {name:'Soft blush', background:'#e7d4d5', pattern:'plain'},
  {name:'Sage paper', background:'#d9e6d5', pattern:'plain'},
  {name:'Lavender paper', background:'#e7deed', pattern:'plain'},
  {name:'Kraft paper', background:'#d3b58d', pattern:'plain'},
  {name:'Fine dots', background:'#f9f5ed', pattern:'dots'},
  {name:'Blue grid', background:'#dbe4ec', pattern:'grid'},
] as const satisfies readonly (Paper & {name:string})[]

export function PaperPresets({paper,disabled,onChoose}:{paper:Paper;disabled:boolean;onChoose:(paper:Paper)=>void}) {
  return <div className="vision-paper-presets" role="group" aria-label="Paper presets">
    {papers.map(({name,background,pattern})=><button key={name} type="button" className="button" disabled={disabled}
      aria-pressed={background.toLowerCase()===paper.background.toLowerCase()&&pattern===paper.pattern}
      onClick={()=>onChoose({background,pattern})}>
      <span aria-hidden="true" className="vision-paper-sample" data-pattern={pattern} style={{backgroundColor:background}}/>
      <span>{name}</span>
    </button>)}
  </div>
}
