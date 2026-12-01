// Implementasi service dashboard versi API asli.
// Asumsi: GET /dashboard/summary ->
//   { totalAssets, assetsWithRfid, activePermissions, pendingPermissions,
//     violationsToday, devicesOnline, devicesTotal, recentLogs: [...] }
import { api } from '../api.js'

export async function getSummary() {
  const { data } = await api.get('/dashboard/summary')
  return data.data || data
}
