// Implementasi service aset versi API asli.
// Asumsi: GET /assets mengembalikan array aset, atau { data: [...] }.
// Satu aset: { id, asset_code, asset_name, category, rfid_uid, status, created_at }
import { api, unwrapList, unwrapObject } from '../api.js'

export async function listAssets({ search } = {}) {
  const { data } = await api.get('/assets', { params: search ? { search } : {} })
  return unwrapList(data)
}

export async function getAsset(id) {
  const { data } = await api.get(`/assets/${id}`)
  return unwrapObject(data)
}

export async function createAsset(payload) {
  const { data } = await api.post('/assets', payload)
  return unwrapObject(data)
}

export async function updateAsset(id, payload) {
  const { data } = await api.put(`/assets/${id}`, payload)
  return unwrapObject(data)
}

export async function deleteAsset(id) {
  await api.delete(`/assets/${id}`)
  return true
}

// POST /assets/:id/rfid — body: { rfid_uid }
// Error 409 dari backend berarti UID sudah tertaut ke aset lain.
export async function linkRfid(id, uid) {
  const { data } = await api.post(`/assets/${id}/rfid`, { rfid_uid: uid })
  return unwrapObject(data)
}
