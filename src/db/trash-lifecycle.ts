export const retentionMs = 30 * 24 * 60 * 60 * 1000

export function unexpiredTrash<T extends { expiresAt: number }>(rows: T[], now = Date.now()): T[] {
  return rows.every(row => row.expiresAt > now) ? rows : rows.filter(row => row.expiresAt > now)
}
