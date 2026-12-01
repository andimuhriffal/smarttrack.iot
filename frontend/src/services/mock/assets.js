import { getDb, nextId } from './mockDb.js'
import { mockDelay } from './utils.js'
import { displayUid, uidsEqual } from '../../lib/status.js'

function assertUniqueCode(db, code, excludeId) {
  const clash = db.assets.find(
    (a) => a.asset_code.toLowerCase() === code.toLowerCase() && a.id !== excludeId,
  )
  if (clash) throw new Error(`Kode aset "${code}" sudah dipakai oleh "${clash.asset_name}".`)
}

function assertUniqueUid(db, uid, excludeId) {
  if (!uid) return
  const clash = db.assets.find(
    (a) => a.rfid_uid && uidsEqual(a.rfid_uid, uid) && a.id !== excludeId,
  )
  if (clash) {
    throw new Error(
      `UID ${displayUid(uid)} sudah tertaut ke aset "${clash.asset_name}" (${clash.asset_code}). Satu UID hanya untuk satu aset.`,
    )
  }
}

export async function listAssets({ search } = {}) {
  await mockDelay()
  const db = getDb()
  const q = (search || '').trim().toLowerCase()
  let rows = [...db.assets]
  if (q) {
    rows = rows.filter(
      (a) =>
        a.asset_code.toLowerCase().includes(q) ||
        a.asset_name.toLowerCase().includes(q) ||
        a.category.toLowerCase().includes(q) ||
        (a.rfid_uid || '').toLowerCase().includes(q),
    )
  }
  return rows
}

export async function getAsset(id) {
  await mockDelay()
  const db = getDb()
  const asset = db.assets.find((a) => a.id === id)
  if (!asset) throw new Error('Aset tidak ditemukan.')
  return asset
}

export async function createAsset(data) {
  await mockDelay()
  const db = getDb()
  const code = (data.asset_code || '').trim()
  if (!code) throw new Error('Kode aset wajib diisi.')
  if (!data.asset_name?.trim()) throw new Error('Nama aset wajib diisi.')
  assertUniqueCode(db, code)
  assertUniqueUid(db, data.rfid_uid)
  const asset = {
    id: nextId('asset'),
    asset_code: code,
    asset_name: data.asset_name.trim(),
    category: data.category?.trim() || 'Lainnya',
    rfid_uid: data.rfid_uid ? displayUid(data.rfid_uid) : null,
    status: data.status || 'aktif',
    created_at: new Date().toISOString(),
  }
  db.assets.unshift(asset)
  return asset
}

export async function updateAsset(id, data) {
  await mockDelay()
  const db = getDb()
  const asset = db.assets.find((a) => a.id === id)
  if (!asset) throw new Error('Aset tidak ditemukan.')
  if (data.asset_code) assertUniqueCode(db, data.asset_code, id)
  if (data.rfid_uid !== undefined) assertUniqueUid(db, data.rfid_uid, id)
  Object.assign(asset, {
    asset_code: data.asset_code?.trim() ?? asset.asset_code,
    asset_name: data.asset_name?.trim() ?? asset.asset_name,
    category: data.category?.trim() ?? asset.category,
    rfid_uid: data.rfid_uid === undefined ? asset.rfid_uid : data.rfid_uid ? displayUid(data.rfid_uid) : null,
    status: data.status ?? asset.status,
  })
  return asset
}

export async function deleteAsset(id) {
  await mockDelay()
  const db = getDb()
  const idx = db.assets.findIndex((a) => a.id === id)
  if (idx === -1) throw new Error('Aset tidak ditemukan.')
  const [removed] = db.assets.splice(idx, 1)
  return removed
}

export async function linkRfid(id, uid) {
  await mockDelay()
  const db = getDb()
  const asset = db.assets.find((a) => a.id === id)
  if (!asset) throw new Error('Aset tidak ditemukan.')
  if (!uid?.trim()) throw new Error('UID wajib diisi.')
  assertUniqueUid(db, uid, id)
  asset.rfid_uid = displayUid(uid)
  return asset
}
