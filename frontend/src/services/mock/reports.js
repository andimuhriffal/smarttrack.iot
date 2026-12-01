import { getDb } from './mockDb.js'
import { mockDelay, enrichLog } from './utils.js'

function filterByDate(rows, from, to) {
  let out = rows
  if (from) out = out.filter((l) => new Date(l.scanned_at) >= new Date(from))
  if (to) out = out.filter((l) => new Date(l.scanned_at) <= new Date(to))
  return out
}

// Laporan pelanggaran: log dengan hasil 'ditolak' atau 'tidak dikenal'.
export async function getViolations({ from, to, result } = {}) {
  await mockDelay()
  const db = getDb()
  let rows = db.logs.filter((l) => l.result === 'ditolak' || l.result === 'tidak dikenal')
  if (result) rows = rows.filter((l) => l.result === result)
  rows = filterByDate(rows, from, to)
  rows.sort((a, b) => new Date(b.scanned_at) - new Date(a.scanned_at))
  return rows.map((l) => enrichLog(l, db))
}

// Riwayat aktivitas: semua log.
export async function getActivity({ from, to, result } = {}) {
  await mockDelay()
  const db = getDb()
  let rows = [...db.logs]
  if (result) rows = rows.filter((l) => l.result === result)
  rows = filterByDate(rows, from, to)
  rows.sort((a, b) => new Date(b.scanned_at) - new Date(a.scanned_at))
  return rows.map((l) => enrichLog(l, db))
}
