import { getDb, nextId } from './mockDb.js'
import { mockDelay } from './utils.js'

export async function listPermissions() {
  await mockDelay()
  const db = getDb()
  return [...db.permissions].sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
}

export async function createPermission({ asset_id, reason, valid_from, valid_until, requested_by, requester_name }) {
  await mockDelay()
  const db = getDb()
  if (!asset_id) throw new Error('Pilih aset yang akan dibawa keluar.')
  if (!reason?.trim()) throw new Error('Alasan wajib diisi.')
  if (!valid_from || !valid_until) throw new Error('Tanggal mulai dan selesai wajib diisi.')
  if (new Date(valid_until) <= new Date(valid_from)) {
    throw new Error('Tanggal selesai (valid_until) harus setelah tanggal mulai (valid_from).')
  }
  const asset = db.assets.find((a) => a.id === asset_id)
  if (!asset) throw new Error('Aset tidak ditemukan.')
  const permission = {
    id: nextId('permission'),
    asset_id,
    requested_by: requested_by || 'usr-2',
    requester_name: requester_name || 'Pemohon',
    reason: reason.trim(),
    status: 'pending',
    valid_from: new Date(valid_from).toISOString(),
    valid_until: new Date(valid_until).toISOString(),
    approved_by: null,
    reject_reason: null,
    created_at: new Date().toISOString(),
  }
  db.permissions.unshift(permission)
  return permission
}

export async function approvePermission(id, { approvedBy } = {}) {
  await mockDelay()
  const db = getDb()
  const permission = db.permissions.find((p) => p.id === id)
  if (!permission) throw new Error('Permohonan tidak ditemukan.')
  if (permission.status !== 'pending') throw new Error('Hanya permohonan pending yang bisa disetujui.')
  permission.status = 'disetujui'
  permission.approved_by = approvedBy || 'usr-1'
  permission.reject_reason = null
  return permission
}

export async function rejectPermission(id, { reason } = {}) {
  await mockDelay()
  const db = getDb()
  const permission = db.permissions.find((p) => p.id === id)
  if (!permission) throw new Error('Permohonan tidak ditemukan.')
  if (permission.status !== 'pending') throw new Error('Hanya permohonan pending yang bisa ditolak.')
  if (!reason?.trim()) throw new Error('Alasan penolakan wajib diisi.')
  permission.status = 'ditolak'
  permission.reject_reason = reason.trim()
  return permission
}
