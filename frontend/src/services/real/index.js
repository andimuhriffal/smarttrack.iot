// Layanan API backend yang dipakai langsung oleh halaman frontend.
import * as auth from './auth.js'
import * as assets from './assets.js'
import * as devices from './devices.js'
import * as permissions from './permissions.js'
import * as logs from './logs.js'
import * as dashboard from './dashboard.js'
import * as reports from './reports.js'
import * as rfid from './rfid.js'
import * as users from './users.js'
import * as damages from './damages.js'
import * as maintenances from './maintenances.js'
import * as rooms from './rooms.js'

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
  returnAsset: permissions.returnAsset,
  cancelPermission: permissions.cancelPermission,
  verifyReturn: permissions.verifyReturn,
}
export const damagesService = {
  listDamages: damages.listDamages,
  inspectDamage: damages.inspectDamage,
  repairDoneDamage: damages.repairDoneDamage,
}
export const maintenancesService = {
  listMaintenances: maintenances.listMaintenances,
  createMaintenance: maintenances.createMaintenance,
  finishMaintenance: maintenances.finishMaintenance,
  approveMaintenance: maintenances.approveMaintenance,
}
export const logsService = {
  listLogs: logs.listLogs,
  markHandled: logs.markHandled,
  getLogStats: logs.getLogStats,
  clearViolationLogs: logs.clearViolationLogs,
  clearAllLogs: logs.clearAllLogs,
  clearAllDamages: logs.clearAllDamages,
  clearAllRoomRequests: logs.clearAllRoomRequests,
  clearAllPermissions: logs.clearAllPermissions,
  listNotifications: logs.listNotifications,
}
export const dashboardService = { getSummary: dashboard.getSummary }
export const reportsService = {
  getViolations: reports.getViolations,
  getActivity: reports.getActivity,
}
export const rfidService = {
  startScanSession: rfid.startScanSession,
  getLatestScan: rfid.getLatestScan,
}
export const usersService = {
  listUsers: users.listUsers,
  createUser: users.createUser,
  deleteUser: users.deleteUser,
}
export const roomsService = {
  listRooms: rooms.listRooms,
  getRoomDetail: rooms.getRoomDetail,
  createRoom: rooms.createRoom,
  updateRoom: rooms.updateRoom,
  deleteRoom: rooms.deleteRoom,
  listRoomRequests: rooms.listRoomRequests,
  createRoomRequest: rooms.createRoomRequest,
  approveRoomRequest: rooms.approveRoomRequest,
  rejectRoomRequest: rooms.rejectRoomRequest,
  completeRoomRequest: rooms.completeRoomRequest,
}
