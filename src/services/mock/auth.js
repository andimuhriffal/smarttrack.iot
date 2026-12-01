import { getDb } from './mockDb.js'
import { mockDelay, publicUser } from './utils.js'

// Login mock: cocokkan email + password dengan user di seed.
// Token palsu berbentuk "mock-token-<id user>".
export async function login({ email, password }) {
  await mockDelay()
  const db = getDb()
  const user = db.users.find((u) => u.email.toLowerCase() === String(email || '').toLowerCase())
  if (!user || user.password !== password) {
    throw new Error('Email atau password salah.')
  }
  return { token: `mock-token-${user.id}`, user: publicUser(user) }
}

export async function logout() {
  await mockDelay()
  return true
}
