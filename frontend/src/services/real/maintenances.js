// Manajemen perbaikan aset (khusus admin).
import { api, unwrapList, unwrapObject } from '../api.js'

export async function listMaintenances() {
  const { data } = await api.get('/maintenances')
  return unwrapList(data)
}

export async function createMaintenance(payload) {
  const { data } = await api.post('/maintenances', payload)
  return unwrapObject(data)
}

export async function finishMaintenance(id, payload = {}) {
  const { data } = await api.put(`/maintenances/${id}/finish`, payload)
  return unwrapObject(data)
}

export async function approveMaintenance(id) {
  const { data } = await api.put(`/maintenances/${id}/approve`)
  return unwrapObject(data)
}
