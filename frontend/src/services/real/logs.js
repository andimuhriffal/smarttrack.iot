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
