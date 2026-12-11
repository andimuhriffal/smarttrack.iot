// Aturan status + warna yang dipakai konsisten di semua halaman.

// --- Hasil pemindaian (4 hasil) ---
export const SCAN_RESULTS = ['diizinkan', 'ditolak', 'tidak dikenal', 'koneksi gagal']

export const RESULT_META = {
  diizinkan: {
    label: 'Diizinkan',
    badge: 'bg-emerald-500/15 text-emerald-300 ring-emerald-500/30',
    dot: 'bg-emerald-500',
  },
  ditolak: {
    label: 'Ditolak',
    badge: 'bg-red-500/15 text-red-300 ring-red-500/30',
    dot: 'bg-red-500',
  },
  'koneksi gagal': {
    label: 'Koneksi Gagal',
    badge: 'bg-zinc-500/20 text-zinc-300 ring-zinc-500/40',
    dot: 'bg-zinc-500',
  },
}

export function resultMeta(result) {
  return RESULT_META[result] || { label: result, badge: 'bg-zinc-500/15 text-zinc-300 ring-zinc-500/30', dot: 'bg-zinc-400' }
}

// --- Status izin ---
// Izin berlaku hanya jika status 'disetujui' DAN sekarang berada di antara
// valid_from dan valid_until. Aturan ini juga diterapkan backend saat scan RFID.
export function isPermissionActive(p, now = new Date()) {
  if (!p || p.status !== 'disetujui' || p.returned_at) return false
  const from = new Date(p.valid_from)
  const until = new Date(p.valid_until)
  return from <= now && now <= until
}

// Status tampilan: aset yang sudah dikembalikan tampil 'dikembalikan'
// (menunggu verifikasi admin), setelah terverifikasi tampil 'selesai'.
// 'disetujui' yang sudah lewat valid_until tampil 'kedaluwarsa'.
export function permissionDisplayStatus(p, now = new Date()) {
  if (!p) return 'pending'
  if (p.returned_at && !p.verified_at) return 'dikembalikan'
  if (p.verified_at) return 'selesai'
  if (p.status === 'disetujui' && new Date(p.valid_until) < now) return 'kedaluwarsa'
  return p.status
}

export const PERMISSION_META = {
  pending: { label: 'Pending', badge: 'bg-amber-500/15 text-amber-300 ring-amber-500/30' },
  disetujui: { label: 'Disetujui', badge: 'bg-sky-500/15 text-sky-300 ring-sky-500/30' },
  ditolak: { label: 'Ditolak', badge: 'bg-red-500/15 text-red-300 ring-red-500/30' },
  kedaluwarsa: { label: 'Kedaluwarsa', badge: 'bg-orange-500/15 text-orange-300 ring-orange-500/30' },
  dikembalikan: { label: 'Dikembalikan', badge: 'bg-violet-500/15 text-violet-300 ring-violet-500/30' },
  dibatalkan: { label: 'Dibatalkan', badge: 'bg-zinc-500/15 text-zinc-300 ring-zinc-500/30' },
  selesai: { label: 'Selesai', badge: 'bg-emerald-500/15 text-emerald-300 ring-emerald-500/30' },
}

export function permissionMeta(status) {
  return PERMISSION_META[status] || { label: status, badge: 'bg-zinc-500/15 text-zinc-300 ring-zinc-500/30' }
}

// --- UID ---
// Normalisasi untuk perbandingan: buang pemisah, huruf besar.
// "04:A3:2B:1C" dan "04A32B1C" dianggap UID yang sama.
export function normalizeUid(uid) {
  return (uid || '').replace(/[^0-9A-Fa-f]/g, '').toUpperCase()
}

export function uidsEqual(a, b) {
  const na = normalizeUid(a)
  const nb = normalizeUid(b)
  return na.length > 0 && na === nb
}

// Format tampil UID: kelompokkan per 2 karakter dengan titik dua.
export function displayUid(uid) {
  const n = normalizeUid(uid)
  if (!n) return '-'
  return n.match(/.{1,2}/g).join(':')
}

// --- Status aset ---
// tersedia -> dipinjam -> menunggu_verifikasi -> tersedia | rusak
// rusak -> perbaiki -> menunggu_verifikasi -> tersedia
export const ASSET_STATUS_META = {
  tersedia: { label: 'Tersedia', badge: 'bg-emerald-500/15 text-emerald-300 ring-emerald-500/30', dot: 'bg-emerald-500' },
  dipinjam: { label: 'Dipinjam', badge: 'bg-sky-500/15 text-sky-300 ring-sky-500/30', dot: 'bg-sky-500' },
  menunggu_verifikasi: { label: 'Menunggu Verifikasi', badge: 'bg-yellow-500/15 text-yellow-300 ring-yellow-500/30', dot: 'bg-yellow-500' },
  rusak: { label: 'Rusak', badge: 'bg-red-500/15 text-red-300 ring-red-500/30', dot: 'bg-red-500' },
  perbaiki: { label: 'Perbaikan', badge: 'bg-violet-500/15 text-violet-300 ring-violet-500/30', dot: 'bg-violet-500' },
}

export function assetStatusMeta(status) {
  return ASSET_STATUS_META[status] || { label: status, badge: 'bg-zinc-500/15 text-zinc-300 ring-zinc-500/30', dot: 'bg-zinc-400' }
}

// Transisi manual yang diizinkan (sama dengan aturan backend).
export const ASSET_TRANSITIONS = {
  tersedia: ['dipinjam', 'rusak'],
  dipinjam: ['menunggu_verifikasi'],
  menunggu_verifikasi: ['tersedia', 'rusak'],
  rusak: ['perbaiki'],
  perbaiki: ['menunggu_verifikasi'],
}
