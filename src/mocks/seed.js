// Data awal (seed) untuk mode mock.
// Semua tanggal dibuat RELATIF terhadap waktu sekarang supaya status
// aktif/kedaluwarsa tetap benar kapan pun demo dijalankan.

const now = Date.now()
const minutes = (n) => new Date(now + n * 60 * 1000).toISOString()
const hours = (n) => new Date(now + n * 60 * 60 * 1000).toISOString()
const days = (n) => new Date(now + n * 24 * 60 * 60 * 1000).toISOString()

export function buildSeed() {
  const users = [
    { id: 'usr-1', name: 'Andi Pratama', email: 'admin@smarttrack.id', password: 'admin123', role: 'admin' },
    { id: 'usr-2', name: 'Budi Santoso', email: 'pemohon@smarttrack.id', password: 'pemohon123', role: 'pemohon' },
    { id: 'usr-3', name: 'Sari Wulandari', email: 'sari@smarttrack.id', password: 'pemohon123', role: 'pemohon' },
    { id: 'usr-4', name: 'Rudi Hartono', email: 'rudi@smarttrack.id', password: 'pemohon123', role: 'pemohon' },
  ]

  const assets = [
    { id: 'ast-1', asset_code: 'AST-LTP-001', asset_name: 'Laptop Dell Latitude 5420', category: 'Laptop', rfid_uid: '04:A3:2B:1C', status: 'aktif', created_at: days(-20) },
    { id: 'ast-2', asset_code: 'AST-LTP-002', asset_name: 'Laptop Lenovo ThinkPad T14', category: 'Laptop', rfid_uid: '04:A3:2B:1D', status: 'aktif', created_at: days(-18) },
    { id: 'ast-3', asset_code: 'AST-LTP-003', asset_name: 'Laptop HP ProBook 440', category: 'Laptop', rfid_uid: '04:A3:2B:1E', status: 'aktif', created_at: days(-15) },
    { id: 'ast-4', asset_code: 'AST-MON-001', asset_name: 'Monitor Samsung 24 inci', category: 'Monitor', rfid_uid: '04:A3:2B:1F', status: 'aktif', created_at: days(-12) },
    { id: 'ast-5', asset_code: 'AST-MON-002', asset_name: 'Monitor LG 27 inci', category: 'Monitor', rfid_uid: '04:A3:2B:20', status: 'aktif', created_at: days(-10) },
    { id: 'ast-6', asset_code: 'AST-PRJ-001', asset_name: 'Proyektor Epson EB-X06', category: 'Proyektor', rfid_uid: '04:A3:2B:21', status: 'aktif', created_at: days(-8) },
    { id: 'ast-7', asset_code: 'AST-PRN-001', asset_name: 'Printer Canon Pixma G2010', category: 'Printer', rfid_uid: '04:A3:2B:22', status: 'aktif', created_at: days(-6) },
    { id: 'ast-8', asset_code: 'AST-LTP-004', asset_name: 'Laptop Asus VivoBook 14', category: 'Laptop', rfid_uid: null, status: 'aktif', created_at: days(-2) },
  ]

  const devices = [
    { id: 'dev-1', device_code: 'DEV-GATE-01', location: 'Pintu Utama', device_status: 'online', last_seen: minutes(-2) },
    { id: 'dev-2', device_code: 'DEV-GATE-02', location: 'Pintu Belakang', device_status: 'online', last_seen: minutes(-6) },
  ]

  const permissions = [
    { id: 'prm-1', asset_id: 'ast-1', requested_by: 'usr-2', requester_name: 'Budi Santoso', reason: 'Service laptop ke vendor resmi', status: 'disetujui', valid_from: days(-1), valid_until: days(2), approved_by: 'usr-1', reject_reason: null, created_at: days(-2) },
    { id: 'prm-2', asset_id: 'ast-2', requested_by: 'usr-3', requester_name: 'Sari Wulandari', reason: 'Presentasi ke klien di luar kantor', status: 'disetujui', valid_from: days(-2), valid_until: hours(-3), approved_by: 'usr-1', reject_reason: null, created_at: days(-3) },
    { id: 'prm-3', asset_id: 'ast-4', requested_by: 'usr-4', requester_name: 'Rudi Hartono', reason: 'Dipinjam untuk acara pelatihan', status: 'pending', valid_from: hours(1), valid_until: days(1), approved_by: null, reject_reason: null, created_at: hours(-5) },
    { id: 'prm-4', asset_id: 'ast-6', requested_by: 'usr-2', requester_name: 'Budi Santoso', reason: 'Dipakai untuk seminar kampus', status: 'ditolak', valid_from: days(-3), valid_until: days(-2), approved_by: 'usr-1', reject_reason: 'Jadwal bentrok dengan acara kantor', created_at: days(-4) },
    { id: 'prm-5', asset_id: 'ast-3', requested_by: 'usr-3', requester_name: 'Sari Wulandari', reason: 'Kerja dari rumah selama seminggu', status: 'disetujui', valid_from: hours(-5), valid_until: days(1), approved_by: 'usr-1', reject_reason: null, created_at: days(-1) },
    { id: 'prm-6', asset_id: 'ast-8', requested_by: 'usr-2', requester_name: 'Budi Santoso', reason: 'Laptop dibawa pulang untuk lembur', status: 'pending', valid_from: days(1), valid_until: days(2), approved_by: null, reject_reason: null, created_at: hours(-2) },
    { id: 'prm-7', asset_id: 'ast-5', requested_by: 'usr-3', requester_name: 'Sari Wulandari', reason: 'Monitor dipinjam tim desain', status: 'disetujui', valid_from: days(-4), valid_until: days(-1), approved_by: 'usr-1', reject_reason: null, created_at: days(-5) },
    { id: 'prm-8', asset_id: 'ast-7', requested_by: 'usr-4', requester_name: 'Rudi Hartono', reason: 'Printer dibawa ke acara pameran', status: 'ditolak', valid_from: days(-2), valid_until: days(-1), approved_by: 'usr-1', reject_reason: 'Dokumen pendukung tidak lengkap', created_at: days(-3) },
  ]

  // ±30 log campuran keempat hasil, tersebar beberapa hari termasuk hari ini.
  // Format: [menit relatif, uid, asset_id, device_id, result, reason]
  const logSpecs = [
    [ -8,   '04:A3:2B:1C', 'ast-1', 'dev-1', 'diizinkan', null],
    [ -22,  '04:A3:2B:1E', 'ast-3', 'dev-1', 'diizinkan', null],
    [ -35,  '04:A3:2B:1D', 'ast-2', 'dev-1', 'ditolak', 'izin_kedaluwarsa'],
    [ -47,  '04:A3:9F:77', null,    'dev-1', 'tidak dikenal', null],
    [ -61,  '04:A3:2B:1C', 'ast-1', 'dev-2', 'diizinkan', null],
    [ -80,  '04:A3:2B:20', 'ast-5', 'dev-1', 'ditolak', 'izin_kedaluwarsa'],
    [ -95,  '04:A3:2B:1F', 'ast-4', 'dev-1', 'diizinkan', null],
    [ -120, '04:A3:2B:21', 'ast-6', 'dev-2', 'ditolak', 'tanpa_izin'],
    [ -150, '04:A3:2B:1C', 'ast-1', 'dev-1', 'koneksi gagal', null],
    [ -180, '04:A3:2B:1E', 'ast-3', 'dev-1', 'diizinkan', null],
    [ -240, '04:A3:55:10', null,    'dev-2', 'tidak dikenal', null],
    [ -300, '04:A3:2B:1D', 'ast-2', 'dev-1', 'ditolak', 'izin_kedaluwarsa'],
    [ -360, '04:A3:2B:22', 'ast-7', 'dev-1', 'ditolak', 'tanpa_izin'],
    [ -420, '04:A3:2B:1F', 'ast-4', 'dev-2', 'diizinkan', null],
    [ -500, '04:A3:2B:1C', 'ast-1', 'dev-1', 'diizinkan', null],
    [ -1500, '04:A3:2B:1E', 'ast-3', 'dev-1', 'diizinkan', null],
    [ -1560, '04:A3:2B:1D', 'ast-2', 'dev-2', 'ditolak', 'izin_kedaluwarsa'],
    [ -1700, '04:A3:2B:20', 'ast-5', 'dev-1', 'diizinkan', null],
    [ -1900, '04:A3:2B:21', 'ast-6', 'dev-1', 'ditolak', 'tanpa_izin'],
    [ -2100, '04:A3:88:41', null,    'dev-1', 'tidak dikenal', null],
    [ -2400, '04:A3:2B:1C', 'ast-1', 'dev-1', 'diizinkan', null],
    [ -2600, '04:A3:2B:1F', 'ast-4', 'dev-2', 'diizinkan', null],
    [ -2900, '04:A3:2B:1E', 'ast-3', 'dev-1', 'koneksi gagal', null],
    [ -3000, '04:A3:2B:22', 'ast-7', 'dev-2', 'ditolak', 'tanpa_izin'],
    [ -3200, '04:A3:2B:1C', 'ast-1', 'dev-1', 'diizinkan', null],
    [ -4300, '04:A3:2B:1D', 'ast-2', 'dev-1', 'ditolak', 'izin_kedaluwarsa'],
    [ -4500, '04:A3:2B:1F', 'ast-4', 'dev-1', 'diizinkan', null],
    [ -4700, '04:A3:2B:20', 'ast-5', 'dev-2', 'diizinkan', null],
    [ -5000, '04:A3:2B:21', 'ast-6', 'dev-1', 'ditolak', 'tanpa_izin'],
    [ -5600, '04:A3:77:02', null,    'dev-1', 'tidak dikenal', null],
  ]

  const logs = logSpecs.map(([offsetMin, rfid_uid, asset_id, device_id, result, reason], i) => ({
    id: `log-${i + 1}`,
    rfid_uid,
    asset_id,
    device_id,
    event_type: 'keluar',
    result,
    reason,
    scanned_at: minutes(offsetMin),
    handled: result === 'diizinkan', // pelanggaran (ditolak/tidak dikenal/koneksi gagal) belum ditangani
  }))

  return {
    users,
    assets,
    devices,
    permissions,
    logs,
    counters: { asset: 8, device: 2, permission: 8, log: logSpecs.length },
  }
}
