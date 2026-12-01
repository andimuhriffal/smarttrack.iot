// Jeda buatan 200–500 ms supaya state loading terlihat (sesuai brief).
export const mockDelay = () => new Promise((r) => setTimeout(r, 200 + Math.random() * 300))

export function publicUser(user) {
  if (!user) return null
  const rest = { ...user }
  delete rest.password
  return rest
}

// Tambahkan info aset + perangkat ke sebuah log (untuk tampilan tabel).
export function enrichLog(log, db) {
  const asset = log.asset_id ? db.assets.find((a) => a.id === log.asset_id) || null : null
  const device = log.device_id ? db.devices.find((d) => d.id === log.device_id) || null : null
  return { ...log, asset, device }
}
