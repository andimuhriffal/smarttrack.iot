// Penyimpanan mock di memori (stateful selama sesi).
// Semua service mock membaca dan mengubah objek ini, sehingga tambah / ubah /
// hapus / setujui langsung tercermin di dashboard dan halaman lain.
// TIDAK ada persistensi ke localStorage — tombol "Reset data demo"
// membangun ulang seed dari nol.
import { buildSeed } from '../../mocks/seed.js'

let db = buildSeed()

export function getDb() {
  return db
}

export function resetDb() {
  db = buildSeed()
  return db
}

export function nextId(kind) {
  db.counters[kind] += 1
  const prefix = { asset: 'ast', device: 'dev', permission: 'prm', log: 'log' }[kind] || kind
  return `${prefix}-${db.counters[kind]}`
}
