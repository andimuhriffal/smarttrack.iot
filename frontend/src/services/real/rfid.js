// Layanan pendaftaran kartu (scan-to-register) — dipakai form Tambah Aset.
// POST /rfid/scan-session memulai sesi 60 detik; GET /rfid/latest-scan
// mengambil UID terakhir yang dipindai reader.
import { api } from '../api.js'

export async function startScanSession() {
  const { data } = await api.post('/rfid/scan-session')
  return data?.data ?? null
}

export async function getLatestScan() {
  const { data } = await api.get('/rfid/latest-scan')
  return data?.data ?? null
}
