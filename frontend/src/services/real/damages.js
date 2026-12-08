// Riwayat kerusakan aset (khusus admin).
import { api, unwrapList, unwrapObject } from '../api.js'

export async function listDamages() {
  const { data } = await api.get('/damages')
  return unwrapList(data)
}

export async function inspectDamage(id, { inspection_result }) {
  const { data } = await api.put(`/damages/${id}/inspect`, { inspection_result })
  return unwrapObject(data)
}

export async function repairDoneDamage(id) {
  const { data } = await api.put(`/damages/${id}/repair-done`)
  return unwrapObject(data)
}
