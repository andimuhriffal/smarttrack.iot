import { getDb } from './mockDb.js'
import { mockDelay, enrichLog } from './utils.js'
import { isPermissionActive } from '../../lib/status.js'

export async function getSummary() {
  await mockDelay()
  const db = getDb()
  const now = new Date()
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const violationsToday = db.logs.filter(
    (l) =>
      (l.result === 'ditolak' || l.result === 'tidak dikenal') &&
      new Date(l.scanned_at) >= todayStart,
  ).length
  const recentLogs = [...db.logs]
    .sort((a, b) => new Date(b.scanned_at) - new Date(a.scanned_at))
    .slice(0, 8)
    .map((l) => enrichLog(l, db))
  return {
    totalAssets: db.assets.length,
    assetsWithRfid: db.assets.filter((a) => a.rfid_uid).length,
    activePermissions: db.permissions.filter((p) => isPermissionActive(p, now)).length,
    pendingPermissions: db.permissions.filter((p) => p.status === 'pending').length,
    violationsToday,
    devicesOnline: db.devices.filter((d) => d.device_status === 'online').length,
    devicesTotal: db.devices.length,
    recentLogs,
  }
}
