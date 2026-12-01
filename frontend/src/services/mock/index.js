// Kumpulan service versi mock — antarmuka fungsinya sama dengan versi real.
import * as auth from './auth.js'
import * as assets from './assets.js'
import * as devices from './devices.js'
import * as permissions from './permissions.js'
import * as logs from './logs.js'
import * as dashboard from './dashboard.js'
import * as reports from './reports.js'
import * as simulator from './simulator.js'
import { resetDb } from './mockDb.js'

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
export const simulatorService = {
  simulate: simulator.simulate,
  simulateWifiDown: simulator.simulateWifiDownClick,
}

// Reset seluruh data demo ke seed awal.
export const resetDemoData = () => {
  resetDb()
  return true
}
