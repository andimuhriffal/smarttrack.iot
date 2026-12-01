import { getDb } from './mockDb.js'
import { mockDelay, enrichLog } from './utils.js'

export async function listLogs({ result, from, to, search, limit } = {}) {
  await mockDelay()
  const db = getDb()
  let rows = [...db.logs].sort((a, b) => new Date(b.scanned_at) - new Date(a.scanned_at))
  if (result) rows = rows.filter((l) => l.result === result)
  if (from) rows = rows.filter((l) => new Date(l.scanned_at) >= new Date(from))
  if (to) rows = rows.filter((l) => new Date(l.scanned_at) <= new Date(to))
  if (search) {
    const q = search.trim().toLowerCase()
    rows = rows.filter((l) => {
      const asset = l.asset_id ? db.assets.find((a) => a.id === l.asset_id) : null
      return (
        (l.rfid_uid || '').toLowerCase().includes(q) ||
        (asset?.asset_code || '').toLowerCase().includes(q) ||
        (asset?.asset_name || '').toLowerCase().includes(q)
      )
    })
  }
  if (limit) rows = rows.slice(0, limit)
  return rows.map((l) => enrichLog(l, db))
}

// Tandai pelanggaran sudah ditangani (state lokal mock).
export async function markHandled(id) {
  await mockDelay()
  const db = getDb()
  const log = db.logs.find((l) => l.id === id)
  if (!log) throw new Error('Log tidak ditemukan.')
  log.handled = true
  return enrichLog(log, db)
}
