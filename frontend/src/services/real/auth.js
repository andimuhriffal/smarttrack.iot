// Implementasi service versi API asli (Express + MySQL).
// Bentuk respons mengikuti respons login backend.
import { api } from '../api.js'

// POST /auth/login
// Respons diasumsikan: { token: "<JWT>", user: { id, name, username, email, role } }
export async function login({ username, password }) {
  const { data } = await api.post('/auth/login', { username, password })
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
