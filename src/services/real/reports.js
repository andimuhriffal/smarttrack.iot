// Implementasi service laporan versi API asli.
// Asumsi: GET /reports/violations?from=&to=&result= -> array log pelanggaran.
// Riwayat aktivitas memakai GET /logs (filter sama).
import { api, unwrapList } from '../api.js'

export async function getViolations({ from, to, result } = {}) {
  const { data } = await api.get('/reports/violations', { params: { from, to, result } })
  return unwrapList(data)
}

export async function getActivity({ from, to, result } = {}) {
  const { data } = await api.get('/logs', { params: { from, to, result } })
  return unwrapList(data)
}
