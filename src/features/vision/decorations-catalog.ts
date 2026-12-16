export const decorations = {
  'paper-clip': { title: 'Paper clip', color: '#66717b', width: 62, height: 110 },
  'binder-clip': { title: 'Binder clip', color: '#35383e', width: 104, height: 94 },
  'leaf-sprig': { title: 'Leaf sprig', color: '#608360', width: 116, height: 132 },
  'pressed-flower': { title: 'Pressed flower', color: '#bd7b91', width: 122, height: 122 },
  'daisy': { title: 'Daisy', color: '#e0bd78', width: 110, height: 110 },
  'kraft-tag': { title: 'Kraft tag', color: '#c39568', width: 108, height: 118 },
  'paper-scrap': { title: 'Torn paper scrap', color: '#dbccb4', width: 142, height: 115 },
  'music-note': { title: 'Music note', color: '#566582', width: 88, height: 106 },
} as const
export type Decoration = keyof typeof decorations
export const decorationKeys = Object.keys(decorations) as Decoration[]
export function isDecoration(value: string): value is Decoration {
  return Object.hasOwn(decorations, value)
}

