// Mesin aturan pemindaian (mock) — menggantikan POST /rfid/scan dari perangkat.
// Aturan validasi izin sama persis dengan backend:
// izin berlaku hanya jika status 'disetujui' DAN sekarang berada di antara
// valid_from dan valid_until.
import { getDb, nextId } from './mockDb.js'
import { isPermissionActive, normalizeUid, uidsEqual } from '../../lib/status.js'

function findAssetByUid(uid) {
  const db = getDb()
  return db.assets.find((a) => a.rfid_uid && uidsEqual(a.rfid_uid, uid)) || null
}

function findActivePermission(assetId, now) {
  const db = getDb()
  return (
    db.permissions.find((p) => p.asset_id === assetId && isPermissionActive(p, now)) || null
  )
}

function findAnyApprovedPermission(assetId) {
  const db = getDb()
  return db.permissions.find((p) => p.asset_id === assetId && p.status === 'disetujui') || null
}

function pushLog({ rfid_uid, asset_id, device_id, result, reason }) {
  const db = getDb()
  const log = {
    id: nextId('log'),
    rfid_uid,
    asset_id: asset_id || null,
    device_id,
    event_type: 'keluar',
    result,
    reason: reason || null,
    scanned_at: new Date().toISOString(),
    handled: result === 'diizinkan',
  }
  db.logs.unshift(log)
  return log
}

// Simulasikan satu pemindaian. Salah satu dari assetId / uid wajib diisi.
// deviceId wajib diisi (perangkat tempat scan terjadi).
// Mengembalikan log baru yang sudah tersimpan.
export function simulateScan({ assetId, uid, deviceId }) {
  const db = getDb()
  const now = new Date()
  const device = db.devices.find((d) => d.id === deviceId) || db.devices[0]
  const device_id = device.id

  let scanUid = (uid || '').trim()
  let asset = null
  if (assetId) {
    asset = db.assets.find((a) => a.id === assetId) || null
    if (asset?.rfid_uid) scanUid = asset.rfid_uid
  }

  if (!scanUid) {
    throw new Error('Pilih aset yang sudah tertaut UID, atau ketik UID secara manual.')
  }

  asset = asset || findAssetByUid(scanUid)

  // UID tidak terdaftar di aset mana pun
  if (!asset) {
    return pushLog({ rfid_uid: normalizeUid(scanUid), asset_id: null, device_id, result: 'tidak dikenal' })
  }

  // Aset dikenal — periksa izin yang masih berlaku
  const active = findActivePermission(asset.id, now)
  if (active) {
    return pushLog({ rfid_uid: asset.rfid_uid, asset_id: asset.id, device_id, result: 'diizinkan' })
  }

  const approved = findAnyApprovedPermission(asset.id)
  const reason = approved ? 'izin_kedaluwarsa' : 'tanpa_izin'
  return pushLog({ rfid_uid: asset.rfid_uid, asset_id: asset.id, device_id, result: 'ditolak', reason })
}

// Simulasikan WiFi perangkat putus: satu log 'koneksi gagal'.
// Aset tetap tercatat (kalau UID dikenal), tapi hasilnya gagal terkirim.
export function simulateWifiDown({ assetId, uid, deviceId }) {
  const db = getDb()
  const device = db.devices.find((d) => d.id === deviceId) || db.devices[0]
  let scanUid = (uid || '').trim()
  let asset = null
  if (assetId) {
    asset = db.assets.find((a) => a.id === assetId) || null
    if (asset?.rfid_uid) scanUid = asset.rfid_uid
  }
  if (!scanUid) {
    throw new Error('Pilih aset atau ketik UID dulu untuk simulasi WiFi putus.')
  }
  asset = asset || findAssetByUid(scanUid)
  return pushLog({
    rfid_uid: asset ? asset.rfid_uid : normalizeUid(scanUid),
    asset_id: asset ? asset.id : null,
    device_id: device.id,
    result: 'koneksi gagal',
  })
}
