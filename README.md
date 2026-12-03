# SmartTrack — Dashboard Keamanan Aset RFID

Dashboard frontend untuk sistem keamanan aset berbasis RFID (prototipe pelatihan).
Aset ditempeli tag RFID pasif; reader di pintu membaca UID tag, sistem memeriksa
izin keluar yang masih berlaku, lalu mencatat hasilnya dan menampilkannya di sini.

> **Status:** frontend berjalan penuh memakai data mock secara default. Backend
> Express + MySQL menyediakan autentikasi; endpoint resource lainnya belum
> dihubungkan ke aplikasi.

## Teknologi

- React 19 + Vite 8 (JavaScript)
- Tailwind CSS v4 (`@tailwindcss/vite`)
- React Router v7
- Axios (mode API asli, lengkap dengan interceptor JWT)
- lucide-react (ikon), react-hot-toast (notifikasi), papaparse (ekspor CSV)

## Instalasi

```bash
npm install
```

## Menjalankan

```bash
npm run dev      # mode mock (default) — tanpa backend
npm run build    # build produksi
npm run preview  # sajikan hasil build
```

Buka `http://localhost:5173`.

## Backend (autentikasi)

Backend berada di folder `backend/` dan membutuhkan MySQL. Atur koneksi database
serta `JWT_SECRET` di `backend/.env`, kemudian jalankan:

```powershell
cd backend
npm install
npm run dev
```

`JWT_SECRET` harus berupa secret non-placeholder minimal 32 karakter. Buat nilai
acak dengan `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`
dan simpan hanya di `backend/.env`.

Endpoint autentikasi:

- `POST http://localhost:5000/api/auth/register` — membuat user dengan role `user`.
- `POST http://localhost:5000/api/auth/login` — mengembalikan JWT dan data user.
- `GET http://localhost:5000/api/auth/me` — membutuhkan header
  `Authorization: Bearer <token>`.
- `GET/POST http://localhost:5000/api/assets` dan
  `GET/PUT/DELETE http://localhost:5000/api/assets/:id` — semua route aset
  membutuhkan Bearer Token. Kolom aset: `asset_code`, `asset_name`, `category`,
  `description`, `rfid_uid`, `condition`, dan `status` (`tersedia`, `keluar`,
  atau `rusak`). `created_at` dan `updated_at` dikelola database.
- `GET http://localhost:5000/health` — cek server.

Password baru disimpan menggunakan bcrypt. Jika database sudah memiliki password
plaintext, buat backup terlebih dahulu lalu jalankan `npm run migrate:passwords`
dari folder `backend/` untuk mengubah password lama menjadi hash. Kolom
`users.password` harus dapat menampung setidaknya 60 karakter (disarankan
`VARCHAR(255)`). Tes autentikasi dapat dijalankan dengan `npm test`.

## Konfigurasi (.env)

Salin `.env.example` menjadi `.env`:

| Variabel | Default | Keterangan |
|---|---|---|
| `VITE_API_URL` | `http://localhost:3000/api` | Base URL API asli |
| `VITE_USE_MOCK` | `true` | `true` = data mock, `false` = API asli |

Beralih ke backend asli **tidak mengubah kode halaman/komponen sama sekali** —
cukup ubah `VITE_USE_MOCK=false` dan jalankan backend di `VITE_API_URL`.
Service layer (`src/services/index.js`) memilih implementasi mock atau real
dari env ini; keduanya punya antarmuka fungsi yang sama.

## Akun demo (mode mock)

| Role | Email | Password |
|---|---|---|
| Admin | `admin@smarttrack.id` | `admin123` |
| Pemohon | `pemohon@smarttrack.id` | `pemohon123` |

Halaman login menampilkan kedua akun ini dengan tombol "Isi otomatis".
Pemohon hanya bisa membuka Dashboard, Izin, dan Monitoring; halaman admin
(Aset, RFID, Perangkat, Alarm, Laporan, Simulator) dialihkan ke Dashboard.

## Cara memakai simulator RFID (mode mock, admin)

Menu **Simulator RFID** (`/dev/simulator`) menggantikan perangkat fisik:

1. Pilih aset (atau "UID bebas" lalu ketik UID manual) dan perangkat reader.
2. Tekan **Simulasikan Scan** — mesin aturan memeriksa izin di data mock:
   - UID tidak terdaftar → **tidak dikenal**
   - Izin `disetujui` masih berlaku → **diizinkan**
   - Tanpa izin / izin kedaluwarsa → **ditolak**
   - Tombol **Simulasikan WiFi Putus** → **koneksi gagal** (fail-closed)
3. Log baru langsung muncul di Dashboard, Monitoring, dan Alarm pada polling
   berikutnya (maks. 5 detik).

## Alur demo yang disarankan

1. Login sebagai admin → lihat Dashboard (auto-refresh 5 detik).
2. Buka Simulator → simulasikan scan laptop yang punya izin aktif (diizinkan),
   laptop yang izinnya kedaluwarsa (ditolak), UID bebas (tidak dikenal),
   dan WiFi putus (koneksi gagal).
3. Cek Monitoring dan Alarm — pelanggaran bisa ditandai "sudah ditangani".
4. Manajemen Aset → tautkan UID ke Laptop Asus (belum tertaut); coba UID yang
   sudah dipakai aset lain untuk melihat error duplikat.
5. Logout → login sebagai pemohon → ajukan izin → logout → login admin →
   setujui/tolak (tolak wajib alasan).
6. Laporan → filter tanggal/hasil → Ekspor CSV.
7. Tombol **Reset data demo** di topbar mengembalikan semua data ke seed awal.

## Aturan bisnis

- Izin berlaku hanya jika status `disetujui` DAN waktu sekarang berada di antara
  `valid_from` dan `valid_until`. Izin `disetujui` yang sudah lewat `valid_until`
  tampil sebagai badge **Kedaluwarsa**.
- Validasi form izin: `valid_until` harus setelah `valid_from`.
- Satu UID hanya untuk satu aset (duplikat menampilkan error jelas).
- Warna hasil pemindaian konsisten di semua halaman: diizinkan (hijau), ditolak
  (merah), tidak dikenal (oranye), koneksi gagal (abu-abu gelap).
- Log tanpa aset = tag tidak dikenal, tampil dengan UID mentahnya.

## Struktur folder

```
src/
  main.jsx, App.jsx, index.css
  lib/            # env, format tanggal, aturan status/warna UID
  hooks/          # usePolling (auto-refresh 5 detik tanpa flicker)
  context/        # AuthContext (token + user di localStorage)
  mocks/          # seed.js — data awal, tanggal relatif terhadap sekarang
  services/
    api.js        # axios + interceptor JWT (401 → logout)
    index.js      # pilih mock/real dari VITE_USE_MOCK
    real/         # implementasi API asli (per resource)
    mock/         # mockDb.js + scanEngine.js + implementasi mock
  components/     # Layout (sidebar/topbar), ProtectedRoute, ui/*
  pages/          # Login, Dashboard, Assets, Rfid, Devices,
                  # Permissions, Monitoring, Alarms, Reports, Simulator
```

## Catatan untuk backend nanti

- `POST /rfid/scan` dan `POST /devices/heartbeat` hanya dipakai perangkat —
  frontend tidak memanggilnya (di mode mock digantikan simulator).
- Endpoint penanda alarm "ditangani" belum ada di spesifikasi backend:
  `logsService.markHandled` di versi real melempar error dengan komentar TODO.
- `POST /devices` mengembalikan API key **sekali saja** — frontend
  menampilkannya di modal dan membuangnya saat modal ditutup.
