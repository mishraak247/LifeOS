import { z } from 'zod'
import { BOARD_WIDTH, BOARD_HEIGHT, kinds } from '../features/vision/domain'
import type { Planner } from './schema'
const color = z.string().regex(/^#[0-9a-fA-F]{6}$/)
const layer = z.strictObject({ id: z.uuid(), kind: z.enum(kinds), x: z.int().min(0).max(BOARD_WIDTH - 20), y: z.int().min(0).max(BOARD_HEIGHT - 20), width: z.int().min(24).max(BOARD_WIDTH), height: z.int().min(24).max(BOARD_HEIGHT), rotation: z.number().min(-180).max(180), color, text: z.string().max(2000), asset: z.uuid().optional() }).refine(l => l.kind === 'photo' ? !!l.asset : !l.asset)
const board = z.strictObject({ id: z.uuid(), title: z.string().trim().min(1).max(160), background: color, pattern: z.enum(['plain','dots','grid']), layers: z.array(layer).max(250) })
export const vision = { visionBoards: z.array(board).max(100) }
export function checkVision(s: Planner) {
  const boards = new Set<string>(), assets = new Set(s.assets.map(a => a.id))
  for (const b of s.visionBoards) {
    if (boards.has(b.id)) throw Error('Duplicate vision board.')
    boards.add(b.id)
    const ids = new Set<string>()
    for (const l of b.layers) {
      if (ids.has(l.id)) throw Error('Duplicate board layer.')
      ids.add(l.id)
      if (l.asset && !assets.has(l.asset)) throw Error('Missing board image.')
    }
  }
}
