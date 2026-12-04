/* eslint-disable react-refresh/only-export-components -- file ini sengaja mengekspor provider + hook useAuth sebagai satu paket konteks */
import { createContext, useCallback, useContext, useMemo, useState } from 'react'
import { authService } from '../services/index.js'

const TOKEN_KEY = 'st_token'
const USER_KEY = 'st_user'

const AuthContext = createContext(null)

function readStoredUser() {
  try {
    const raw = localStorage.getItem(USER_KEY)
    const token = localStorage.getItem(TOKEN_KEY)
    if (!raw || !token || token.startsWith('mock-token-')) {
      localStorage.removeItem(USER_KEY)
      localStorage.removeItem(TOKEN_KEY)
      return null
    }
    const user = JSON.parse(raw)
    if (user.role === 'user') user.role = 'pemohon'
    return { user, token }
  } catch {
    return null
  }
}

export function AuthProvider({ children }) {
  // Pulihkan sesi dari localStorage lewat lazy initializer (bukan effect)
  // supaya tidak ada setState sinkron di dalam effect.
  const [user, setUser] = useState(() => readStoredUser()?.user || null)
  const [token, setToken] = useState(() => readStoredUser()?.token || null)
  const [ready] = useState(true)

  const login = useCallback(async (username, password) => {
    const { token: t, user: u } = await authService.login({ username, password })
    localStorage.setItem(TOKEN_KEY, t)
    localStorage.setItem(USER_KEY, JSON.stringify(u))
    setToken(t)
    setUser(u)
    return u
  }, [])

  const logout = useCallback(async () => {
    try {
      await authService.logout()
    } catch {
      // logout tidak boleh gagal hanya karena jaringan
    }
    localStorage.removeItem(TOKEN_KEY)
    localStorage.removeItem(USER_KEY)
    setToken(null)
    setUser(null)
  }, [])

  const value = useMemo(
    () => ({
      user,
      token,
      ready,
      isAuthenticated: Boolean(user && token),
      isAdmin: user?.role === 'admin',
      login,
      logout,
    }),
    [user, token, ready, login, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth harus dipakai di dalam <AuthProvider>')
  return ctx
}
