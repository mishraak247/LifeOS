import type { JSONContent } from '@tiptap/core'
import type { Planner } from '../../db/schema'

export const tables = ['tasks', 'logs', 'events', 'projects', 'habits', 'checks', 'products', 'lists', 'items', 'recipes', 'meals', 'folders', 'notes', 'moneyEntries', 'moneyBills', 'moneyBudgets', 'visionBoards', 'goals', 'advancedTrackers', 'supplements', 'workoutPlans', 'workoutSessions', 'focusRuns', 'reminders', 'principles'] as const
export function csvCell(value: unknown) {
  let text = value == null ? '' : typeof value === 'object' ? JSON.stringify(value) : String(value)
  // Avoid interpreting user-entered data as a spreadsheet formula, including leading whitespace/control characters.
  const first = Array.from(text).find(c => c.charCodeAt(0) > 31 && !/\s/.test(c))
  if ((first !== undefined && '=+-@'.includes(first)) || /^[\t\r\n]/.test(text)) text = "'" + text
  return '"' + text.replaceAll('"', '""') + '"'
}
export function csvTable(data: Planner, table: (typeof tables)[number]) {
  const rows: Record<string, unknown>[] = data[table].map((r) => ({ ...r }))
  const columns = [...new Set(rows.flatMap((r) => Object.keys(r)))].sort()
  return '\ufeff' + (columns.length ? [columns.map(csvCell).join(','), ...rows.map((r) => columns.map((k) => csvCell(r[k])).join(','))].join('\r\n') : '')
}
const esc = (s: string) => s.replace(/[\\`*_{}[\]()#+.!|<>]/g, '\\$&')
type AssetExtension = (id: string) => 'png' | 'jpg'
const jpeg: AssetExtension = () => 'jpg'
function inline(n: JSONContent, ext: AssetExtension = jpeg): string {
  if (n.type === 'hardBreak') return '  \n'
  if (n.type === 'image') return '![' + esc(String(n.attrs?.alt ?? 'Image')) + '](assets/' + String(n.attrs?.src) + '.' + ext(String(n.attrs?.src)) + ')'
  if (n.type !== 'text') return (n.content ?? []).map(c => inline(c, ext)).join('')
  let text = esc(n.text ?? '')
  for (const mark of n.marks ?? []) {
    if (mark.type === 'bold') text = '**' + text + '**'
    if (mark.type === 'italic') text = '*' + text + '*'
    if (mark.type === 'strike') text = '~~' + text + '~~'
    if (mark.type === 'code') text = '`' + (n.text ?? '').replaceAll('`', '\\`') + '`'
    if (mark.type === 'link') text = '[' + text + '](<' + String(mark.attrs?.href ?? '').replaceAll('>', '%3E').replaceAll('<', '%3C') + '>)'
  }
  return text
}
export function markdown(n: JSONContent, ext: AssetExtension = jpeg): string {
  const children = n.content ?? []
  const blocks = () => children.map(c => markdown(c, ext)).join('\n\n')
  const text = () => children.map(c => inline(c, ext)).join('')
  switch (n.type) {
    case 'doc': return blocks()
    case 'paragraph': return text()
    case 'heading': return '#'.repeat(Number(n.attrs?.level ?? 1)) + ' ' + text()
    case 'blockquote': return blocks().split('\n').map((s) => '> ' + s).join('\n')
    case 'horizontalRule': return '---'
    case 'image': return inline(n, ext)
    case 'codeBlock': {
      const raw = children.map((c) => c.text ?? '').join('')
      const fence = '`'.repeat(Math.max(3, ...Array.from(raw.matchAll(/`+/g), (m) => m[0].length + 1)))
      return fence + '\n' + raw + '\n' + fence
    }
    case 'bulletList': case 'orderedList': case 'taskList':
      return children.map((c, i) => {
        const marker = n.type === 'orderedList' ? `${Number(n.attrs?.start ?? 1) + i}. ` : n.type === 'taskList' ? `- [${c.attrs?.checked ? 'x' : ' '}] ` : '- '
        return marker + markdown(c, ext).replaceAll('\n', '\n' + ' '.repeat(marker.length))
      }).join('\n')
    case 'listItem': case 'taskItem': return blocks()
    case 'table': {
      const rows = children.map((r) => (r.content ?? []).map((c) => markdown(c, ext).replaceAll('\n', ' ')))
      const width = Math.max(0, ...rows.map((r) => r.length))
      if (!width) return ''
      const line = (r: string[]) => '| ' + Array.from({ length: width }, (_, i) => r[i] ?? '').join(' | ') + ' |'
      return [line(rows[0] ?? []), line(Array.from({ length: width }, () => '---')), ...rows.slice(1).map(line)].join('\n')
    }
    case 'tableCell': case 'tableHeader': return blocks()
    default: return n.type === 'text' ? inline(n, ext) : blocks()
  }
}
export function notebookMarkdown(state: Planner) {
  const pngs = new Set(state.assets.filter(a => a.blob.type === 'image/png').map(a => a.id))
  const ext: AssetExtension = id => pngs.has(id) ? 'png' : 'jpg'
  return state.notes.filter((n) => !n.trash).map((n) => {
    const path: string[] = []
    let folder = n.folder
    while (folder && path.length < 33) {
      const found = state.folders.find((f) => f.id === folder)
      if (!found) break
      path.unshift(found.title)
      folder = found.parent
    }
    return '# ' + esc(n.title || 'Untitled note') + '\n\n' + (path.length ? 'Folder: ' + esc(path.join(' / ')) + '\n\n' : '') + (n.day ? 'Day note: ' + n.day + '\n\n' : '') + markdown(n.doc, ext) + (n.drawing?.strokes.length ? '\n\n[Drawing included in full LifeOS backup, not Markdown.]' : '')
  }).join('\n\n---\n\n')
}
