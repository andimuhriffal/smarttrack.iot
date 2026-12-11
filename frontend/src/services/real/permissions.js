// Implementasi service izin versi API asli.
// Asumsi: GET /permissions -> array permohonan.
// Satu permohonan: { id, asset_id, requested_by, requester_name, reason,
//   status: 'pending'|'disetujui'|'ditolak', valid_from, valid_until,
//   approved_by, reject_reason, created_at }
import { api, unwrapList, unwrapObject } from '../api.js'

export async function listPermissions() {
  const { data } = await api.get('/permissions')
  return unwrapList(data)
}

export async function createPermission(payload) {
  const { data } = await api.post('/permissions', payload)
  return unwrapObject(data)
}

export async function approvePermission(id) {
  const { data } = await api.put(`/permissions/${id}/approve`)
  return unwrapObject(data)
}

export async function rejectPermission(id, { reason }) {
  const { data } = await api.put(`/permissions/${id}/reject`, { reason })
  return unwrapObject(data)
}

// POST /permissions/:id/return — peminjam mengembalikan aset.
// body: { condition: 'baik'|'rusak', damage_description? }
export async function returnAsset(id, { condition, damage_description }) {
  const { data } = await api.post(`/permissions/${id}/return`, { condition, damage_description })
  return unwrapObject(data)
}

// PUT /permissions/:id/verify-return — admin memverifikasi pengembalian.
// body: { result: 'baik'|'rusak', note? }
export async function verifyReturn(id, { result, note }) {
  const { data } = await api.put(`/permissions/${id}/verify-return`, { result, note })
  return unwrapObject(data)
}

// POST /permissions/:id/cancel — peminjam membatalkan peminjaman.
export async function cancelPermission(id) {
  const { data } = await api.post(`/permissions/${id}/cancel`)
  return unwrapObject(data)
}
