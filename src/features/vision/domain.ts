export const BOARD_WIDTH = 1200
export const BOARD_HEIGHT = 800
export const kinds = ['photo', 'text', 'note', 'sticker', 'tape', 'pin'] as const
export type Kind = (typeof kinds)[number]
export type Layer = { id: string; kind: Kind; x: number; y: number; width: number; height: number; rotation: number; color: string; text: string; asset?: string | undefined }
export type LayerGroup = { id: string; layerIds: string[] }
export type Board = { id: string; title: string; background: string; pattern: 'plain' | 'dots' | 'grid'; layers: Layer[]; groups?: LayerGroup[] | undefined }
export const stickers = ['★', '♥', '✿', '✦', '☀', '☾', '✓']
export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
export const angle = (v: number) => ((v + 180) % 360 + 360) % 360 - 180
export function newBoard(title = 'My vision board'): Board {
  return { id: crypto.randomUUID(), title, background: '#efe8da', pattern: 'plain', layers: [] }
}
export function newLayer(kind: Kind, count: number, asset?: string): Layer {
  const dims: Record<Kind, [number, number]> = { photo: [260, 220], text: [320, 100], note: [220, 200], sticker: [88, 88], tape: [150, 42], pin: [40, 40] }
  const [width, height] = dims[kind]
  return { id: crypto.randomUUID(), kind, x: 100 + (count % 8) * 65, y: 100 + (count % 6) * 45, width, height, rotation: kind === 'tape' ? -12 : 0, color: kind === 'text' ? '#42392f' : kind === 'note' ? '#f4dfa4' : kind === 'tape' ? '#b8c9a3' : '#b47871', text: kind === 'text' ? 'Make it happen.' : kind === 'note' ? 'A small step today' : kind === 'sticker' ? '★' : '', ...(asset ? { asset } : {}) }
}
export function moveLayer(layer: Layer, dx: number, dy: number): Layer {
  return { ...layer, x: clamp(Math.round(layer.x + dx), 0, BOARD_WIDTH - 20), y: clamp(Math.round(layer.y + dy), 0, BOARD_HEIGHT - 20) }
}
export function resizeLayer(layer: Layer, dx: number, dy: number): Layer {
  const a = layer.rotation * Math.PI / 180
  return { ...layer, width: clamp(Math.round(layer.width + dx * Math.cos(a) + dy * Math.sin(a)), 24, BOARD_WIDTH), height: clamp(Math.round(layer.height - dx * Math.sin(a) + dy * Math.cos(a)), 24, BOARD_HEIGHT) }
}
export function reorder(layers: Layer[], id: string, delta: number): Layer[] {
  const i = layers.findIndex(l => l.id === id)
  if (i < 0) return layers
  const j = clamp(i + delta, 0, layers.length - 1)
  if (i === j) return layers
  const next = [...layers]; const [item] = next.splice(i, 1); next.splice(j, 0, item!); return next
}
export function duplicateBoard(board: Board): Board {
  return { ...copySelection({...board, layers: []}, board, board.layers.map(l=>l.id), 0), id: crypto.randomUUID(), title: (board.title + ' copy').slice(0, 160) }
}
export function wrapText(text: string, columns: number, rows: number): string[] {
  const out: string[] = [], width = Math.max(1, Math.floor(columns))
  for (const line of text.split('\n')) {
    const rest = Array.from(line)
    if (!rest.length) out.push('')
    while (rest.length) {
      let n = Math.min(width, rest.length)
      if (n < rest.length) { const space = rest.slice(0, n).lastIndexOf(' '); if (space > 0) n = space }
      out.push(rest.splice(0, n).join('').trimEnd())
      while (rest[0] === ' ') rest.shift()
    }
  }
  if (out.length > rows) { const visible = out.slice(0, Math.max(1, rows)); visible[visible.length - 1] = Array.from(visible.at(-1)!).slice(0, Math.max(0, width - 1)).join('') + '…'; return visible }
  return out
}

/** Move a selection by a shared bounded delta so relative positions are preserved. */
export function moveSelection(layers: Layer[], ids: readonly string[], dx: number, dy: number): Layer[] {
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) throw Error('Invalid movement.')
  const keys = new Set(ids), selected = layers.filter(l => keys.has(l.id))
  if (!selected.length) return layers
  const x = clamp(Math.round(dx), -Math.min(...selected.map(l=>l.x)), BOARD_WIDTH-20-Math.max(...selected.map(l=>l.x)))
  const y = clamp(Math.round(dy), -Math.min(...selected.map(l=>l.y)), BOARD_HEIGHT-20-Math.max(...selected.map(l=>l.y)))
  return layers.map(l=>keys.has(l.id)?{...l,x:l.x+x,y:l.y+y}:l)
}

export function expandedSelection(board: Board, ids: readonly string[]): string[] {
  const wanted = new Set(ids)
  for (const group of board.groups ?? []) if (group.layerIds.some(id=>wanted.has(id))) for (const id of group.layerIds) wanted.add(id)
  return board.layers.filter(l=>wanted.has(l.id)).map(l=>l.id)
}
export function pruneGroups(board: Board): Board {
  const ids = new Set(board.layers.map(l=>l.id))
  const groups = (board.groups ?? []).map(g=>({...g,layerIds:g.layerIds.filter(id=>ids.has(id))})).filter(g=>g.layerIds.length>=2)
  if(groups.length)return {...board,groups}
  const out={...board};delete out.groups;return out
}
export function setGrouping(board: Board, ids: readonly string[], remove = false): Board {
  const selected=expandedSelection(board,ids),set=new Set(selected)
  if(selected.length<2)return board
  const groups=(board.groups??[]).filter(g=>!g.layerIds.some(id=>set.has(id)))
  return pruneGroups({...board,groups:remove?groups:[...groups,{id:crypto.randomUUID(),layerIds:selected}]})
}
export function copySelection(target: Board, source: Board, ids: readonly string[], offset = 25): Board {
  const selected=new Set(expandedSelection(source,ids))
  const layerMap=new Map<string,string>()
  const copies=moveSelection(source.layers,[...selected],offset,offset).filter(l=>selected.has(l.id)).map(l=>{
    const id=crypto.randomUUID();layerMap.set(l.id,id);return {...l,id}
  })
  const groups=(source.groups??[]).filter(g=>g.layerIds.every(id=>selected.has(id))).map(g=>({id:crypto.randomUUID(),layerIds:g.layerIds.map(id=>layerMap.get(id)!)}))
  return pruneGroups({...target,layers:[...target.layers,...copies],groups:[...(target.groups??[]),...groups]})
}
