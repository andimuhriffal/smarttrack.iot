// Implementasi service versi API asli (Express + MySQL).
// Asumsi bentuk respons (ditulis di komentar tiap fungsi) mengikuti kontrak
// API di brief. Belum bisa diuji karena backend belum ada.
import { api } from '../api.js'

// POST /auth/login
// Respons diasumsikan: { token: "<JWT>", user: { id, name, email, role } }
export async function login({ email, password }) {
  const { data } = await api.post('/auth/login', { email, password })
  return { token: data.token, user: data.user }
}

// POST /auth/logout
export async function logout() {
  try {
    await api.post('/auth/logout')
  } catch {
    // logout lokal tetap jalan walau server tidak merespons
  }
  return true
}
