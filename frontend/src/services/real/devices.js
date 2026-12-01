// Implementasi service perangkat versi API asli.
// Asumsi: GET /devices -> array { id, device_code, location, device_status, last_seen }.
// POST /devices -> { device: {...}, api_key: "..." } (api_key hanya sekali).
import { api, unwrapList, unwrapObject } from '../api.js'

export async function listDevices() {
  const { data } = await api.get('/devices')
  return unwrapList(data)
}

export async function createDevice({ device_code, location }) {
  const { data } = await api.post('/devices', { device_code, location })
  const body = unwrapObject(data)
  return { device: body.device || body, apiKey: body.api_key || body.apiKey }
}
