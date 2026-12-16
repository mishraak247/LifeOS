import type { Layer } from './domain'

import type { Decoration } from './decorations-catalog'

export function DecorationArt({ layer, decoration }: { layer: Layer; decoration: Decoration }) {
  const { width, height, color } = layer
  return <svg width={width} height={height} viewBox="0 0 100 100" aria-hidden="true" data-decoration={decoration}>
    {decoration === 'paper-clip' && <path d="M60 27v44c0 10-7 15-14 15s-13-5-13-13V28c0-12 8-19 19-19s18 8 18 19v46c0 12-9 21-21 21s-21-8-21-19V35"
      fill="none" stroke={color} strokeWidth="6" strokeLinecap="round" />}
    {decoration === 'binder-clip' && <>
      <path d="M32 43C31 32 22 17 29 12c6-5 35-5 42 0 7 5-2 20-3 31M40 45c0 17-11 27-11 35m31-35c0 17 11 27 11 35"
        fill="none" stroke="#9a9ca2" strokeWidth="5" strokeLinecap="round" />
      <path d="M23 41h54l8 36H15z" fill={color} />
      <rect x="14" y="74" width="72" height="7" rx="3.5" fill={color} />
      <path d="M20 66h60" stroke="#fff" opacity=".21" strokeWidth="2" />
    </>}
    {decoration === 'leaf-sprig' && <>
      <path d="M29 91Q44 65 57 46q9-13 13-31" fill="none" stroke={color} strokeWidth="5" strokeLinecap="round" />
      <path d="M40 73Q13 73 11 47q21-3 32 22m3-7q-2-22 24-26-1 22-24 26m11-17Q34 39 35 16q22 5 22 29m8-17q1-20 21-24-1 19-21 24m-11 42q10-16 31-12-10 18-31 12"
        fill={color} />
      <path d="M17 52q9 11 22 17m1-45q8 12 15 17m12-17 14-15" fill="none" stroke="#fff" opacity=".32" strokeWidth="2" />
    </>}
    {(decoration === 'pressed-flower' || decoration === 'daisy') && <>
      {Array.from({length: decoration === 'daisy' ? 10 : 6}, (_,index) => (
        <ellipse key={index} cx="50" cy={decoration === 'daisy' ? '25' : '27'}
          rx={decoration === 'daisy' ? '8' : '15'} ry="20"
          transform={`rotate(${index * 360 / (decoration === 'daisy' ? 10 : 6)} 50 50)`}
          fill={decoration === 'daisy' ? '#fcf8ec' : color} stroke={decoration === 'daisy' ? '#e7ddc7' : '#fff'} strokeOpacity=".5" strokeWidth="1.3" />
      ))}
      <circle cx="50" cy="50" r="13" fill={decoration === 'daisy' ? color : '#f3cb87'} />
      <circle cx="47" cy="47" r="3" fill="#fff" opacity=".55" />
    </>}
    {decoration === 'kraft-tag' && <>
      <path d="M52 9l34 20 2 58-71 2-2-58z" fill={color} stroke="#72624b" strokeOpacity=".5" strokeWidth="2"/>
      <circle cx="50" cy="28" r="6" fill="#f8eee0" stroke="#9d7956" strokeWidth="1.5"/>
      <path d="M49 27C39 19 35 3 48 5c9 2 8 16 2 22" fill="none" stroke="#705344" strokeWidth="2.5" strokeLinecap="round"/>
      <path d="M28 62h44m-38 10h32" stroke="#584736" strokeWidth="1.5" strokeOpacity=".3"/>
    </>}
    {decoration === 'paper-scrap' && <>
      <path d="M9 12l81-2 5 66-12-3-10 9-11-4-10 7-9-5-11 8-8-5-12 4z" fill={color}/>
      <path d="M21 31h57M20 40h59M22 49h60M23 58h57" stroke="#4f4138" strokeWidth="1" strokeOpacity=".21"/>
      <path d="M31 13l2 69" stroke="#913d47" strokeWidth=".8" strokeOpacity=".28"/>
    </>}
    {decoration === 'music-note' && <>
      <path d="M41 73V20l40-9v48M42 31l38-9" fill="none" stroke={color} strokeWidth="8" strokeLinejoin="round" />
      <ellipse cx="31" cy="75" rx="15" ry="11" transform="rotate(-16 31 75)" fill={color} />
      <ellipse cx="70" cy="62" rx="15" ry="11" transform="rotate(-16 70 62)" fill={color} />
    </>}
  </svg>
}
