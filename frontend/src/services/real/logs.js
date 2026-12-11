// Implementasi service log versi API asli.
// Asumsi: GET /logs?result=&from=&to=&search=&limit= mengembalikan array log.
// Satu log: { id, rfid_uid, asset_id, asset (opsional), device_id, device
//   (opsional), event_type, result, reason, scanned_at, handled }
import { api, unwrapList, unwrapObject } from '../api.js'

export async function listLogs({ result, from, to, search, limit } = {}) {
  const { data } = await api.get('/logs', { params: { result, from, to, search, limit } })
  return unwrapList(data)
}

export async function markHandled(id) {
  const { data } = await api.put(`/logs/${id}/handle`)
  return unwrapObject(data)
}

export async function getLogStats() {
  const { data } = await api.get('/logs/stats')
  return unwrapObject(data)
}

export async function clearViolationLogs() {
  const { data } = await api.delete('/logs/violations')
  return unwrapObject(data)
}

export async function clearAllLogs() {
  const { data } = await api.delete('/logs/all')
  return unwrapObject(data)
}

export async function clearAllDamages() {
  const { data } = await api.delete('/damages/all')
  return unwrapObject(data)
}

export async function clearAllRoomRequests() {
  const { data } = await api.delete('/rooms/requests/all')
  return unwrapObject(data)
}

export async function clearAllPermissions() {
  const { data } = await api.delete('/permissions/all')
  return unwrapObject(data)
}

export async function listNotifications() {
  const { data } = await api.get('/notifications')
  return unwrapList(data)
}
