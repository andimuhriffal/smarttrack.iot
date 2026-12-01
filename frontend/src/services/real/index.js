// Kumpulan service versi API asli — antarmuka fungsinya sama dengan versi mock.
// Simulator TIDAK ada di mode real: /rfid/scan dan /devices/heartbeat hanya
// dipakai perangkat, bukan frontend.
import * as auth from './auth.js'
import * as assets from './assets.js'
import * as devices from './devices.js'
import * as permissions from './permissions.js'
import * as logs from './logs.js'
import * as dashboard from './dashboard.js'
import * as reports from './reports.js'

export const authService = { login: auth.login, logout: auth.logout }
export const assetsService = {
  listAssets: assets.listAssets,
  getAsset: assets.getAsset,
  createAsset: assets.createAsset,
  updateAsset: assets.updateAsset,
  deleteAsset: assets.deleteAsset,
  linkRfid: assets.linkRfid,
}
export const devicesService = {
  listDevices: devices.listDevices,
  createDevice: devices.createDevice,
}
export const permissionsService = {
  listPermissions: permissions.listPermissions,
  createPermission: permissions.createPermission,
  approvePermission: permissions.approvePermission,
  rejectPermission: permissions.rejectPermission,
}
export const logsService = { listLogs: logs.listLogs, markHandled: logs.markHandled }
export const dashboardService = { getSummary: dashboard.getSummary }
export const reportsService = {
  getViolations: reports.getViolations,
  getActivity: reports.getActivity,
}
export const simulatorService = null

export const resetDemoData = () => {
  throw new Error('Reset data demo hanya tersedia di mode mock.')
}
