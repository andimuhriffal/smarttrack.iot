import { getDb, nextId } from './mockDb.js'
import { mockDelay } from './utils.js'

function randomApiKey() {
  const chars = 'abcdef0123456789'
  let key = ''
  for (let i = 0; i < 32; i++) key += chars[Math.floor(Math.random() * chars.length)]
  return key
}

export async function listDevices() {
  await mockDelay()
  const db = getDb()
  return [...db.devices]
}

export async function createDevice({ device_code, location }) {
  await mockDelay()
  const db = getDb()
  const code = (device_code || '').trim()
  if (!code) throw new Error('Kode perangkat wajib diisi.')
  if (!location?.trim()) throw new Error('Lokasi perangkat wajib diisi.')
  const clash = db.devices.find((d) => d.device_code.toLowerCase() === code.toLowerCase())
  if (clash) throw new Error(`Kode perangkat "${code}" sudah terdaftar.`)
  const apiKey = randomApiKey()
  const device = {
    id: nextId('device'),
    device_code: code,
    location: location.trim(),
    device_status: 'offline',
    last_seen: null,
    api_key_hash: `mock-hash-${apiKey.slice(0, 8)}`,
  }
  db.devices.push(device)
  // API key dikembalikan HANYA di respons pembuatan ini — halaman wajib
  // menampilkannya sekali, lalu membuangnya.
  return { device, apiKey }
}
