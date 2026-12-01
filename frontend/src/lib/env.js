// Konfigurasi environment — satu-satunya tempat membaca import.meta.env.
export const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api'
export const USE_MOCK = (import.meta.env.VITE_USE_MOCK ?? 'true') !== 'false'
