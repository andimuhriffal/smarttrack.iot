import axios from 'axios'
import { API_URL } from '../lib/env.js'

// Axios instance untuk mode API asli.
// Interceptor: sisipkan JWT di setiap request; kalau API balas 401,
// hapus token dan arahkan ke halaman login.
export const api = axios.create({
  baseURL: API_URL,
  timeout: 10000,
})

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('st_token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('st_token')
      localStorage.removeItem('st_user')
      if (window.location.pathname !== '/login') {
        window.location.href = '/login'
      }
    }
    return Promise.reject(error)
  },
)

// Pesan error yang ramah untuk ditampilkan ke pengguna.
export function apiErrorMessage(error, fallback = 'Terjadi kesalahan. Coba lagi.') {
  return error?.response?.data?.message || error?.message || fallback
}

// Bentuk respons diasumsikan: array langsung, atau { data: [...] }.
export function unwrapList(data) {
  if (Array.isArray(data)) return data
  if (Array.isArray(data?.data)) return data.data
  return []
}

export function unwrapObject(data) {
  if (data && typeof data === 'object' && !Array.isArray(data) && data.data) return data.data
  return data
}
