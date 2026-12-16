export type SearchRecord = { name: string; kind: string; path: string; extra: string; date?: string }
export function rankResults(records: readonly SearchRecord[], query: string) {
  const normalized = query.trim().toLocaleLowerCase()
  const words = normalized.split(/\s+/).filter(Boolean)
  if (!words.length) return []
  return records.flatMap((record, index) => {
    const name = record.name.toLocaleLowerCase()
    const text = (name + ' ' + record.extra + ' ' + record.kind + ' ' + (record.date ?? '')).toLocaleLowerCase()
    if (!words.every(word => text.includes(word))) return []
    const rank = name === normalized ? 0 : name.startsWith(normalized) ? 1 : name.includes(normalized) ? 2 : words.every(word => name.includes(word)) ? 3 : 4
    return [{ record, rank, index }]
  }).sort((a,b) => a.rank - b.rank || a.index - b.index).map(item => item.record)
}
