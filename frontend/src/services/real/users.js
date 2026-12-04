// Implementasi service manajemen user versi API asli (admin saja).
// GET /users -> array { id, name, username, email, role, created_at }.
// POST /users -> { id, name, username, email, role, created_at }.
import { api, unwrapList, unwrapObject } from '../api.js'

export async function listUsers() {
  const { data } = await api.get('/users')
  return unwrapList(data)
}

export async function createUser({ name, username, password, role }) {
  const { data } = await api.post('/users', { name, username, password, role })
  return unwrapObject(data)
}

export async function deleteUser(id) {
  const { data } = await api.delete(`/users/${id}`)
  return unwrapObject(data)
}
