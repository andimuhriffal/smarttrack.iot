// Implementasi service log versi API asli.
// Asumsi: GET /logs?result=&from=&to=&search=&limit= mengembalikan array log.
// Satu log: { id, rfid_uid, asset_id, asset (opsional), device_id, device
//   (opsional), event_type, result, reason, scanned_at, handled }
import { api, unwrapList } from '../api.js'

export async function listLogs({ result, from, to, search, limit } = {}) {
  const { data } = await api.get('/logs', { params: { result, from, to, search, limit } })
  return unwrapList(data)
}

// TODO: endpoint belum ada di backend — backend perlu menyediakan endpoint
// untuk menandai alarm sudah ditangani (mis. PUT /logs/:id/handle).
export async function markHandled() {
  throw new Error('Endpoint penanda alarm belum tersedia di backend.')
}
