// Service simulator — HANYA ada di mode mock.
// Di mode real halaman simulator disembunyikan (simulatorService = null).
import { mockDelay } from './utils.js'
import { simulateScan, simulateWifiDown } from './scanEngine.js'

export async function simulate({ assetId, uid, deviceId }) {
  await mockDelay()
  return simulateScan({ assetId, uid, deviceId })
}

export async function simulateWifiDownClick({ assetId, uid, deviceId }) {
  await mockDelay()
  return simulateWifiDown({ assetId, uid, deviceId })
}
