# SmartTrack — Dashboard Keamanan Aset RFID

Frontend React untuk monitoring keamanan aset berbasis RFID, terhubung langsung
ke API Express + MySQL. Frontend tidak menyertakan akun demo, seed data, atau
layanan mock.

## Menjalankan

Frontend:

```powershell
cd frontend
npm install
npm run dev
```

Backend memerlukan MySQL dan konfigurasi `backend/.env` dengan kredensial
database serta `JWT_SECRET` non-placeholder minimal 32 karakter:

```powershell
cd backend
npm install
npm run dev
```

Backend berjalan pada `PORT` di `backend/.env` (default `3000`; workspace ini
menggunakan `5000`). Cek `http://localhost:<PORT>/health`. Tes backend:
`cd backend; npm test`.

## Konfigurasi frontend

Salin `frontend/.env.example` menjadi `frontend/.env` bila belum ada:

| Variabel | Default | Keterangan |
|---|---|---|
| `VITE_API_URL` | `http://localhost:3000/api` | URL dasar API backend; gunakan port yang sama dengan `PORT` |

Frontend selalu memakai backend API. Login memakai akun yang terdaftar pada
tabel `users`; tidak ada kredensial bawaan di project.

## Endpoint

- `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`
- `/api/assets` — CRUD aset dan taut UID RFID
- `/api/devices` — kelola perangkat reader
- `/api/permissions` — permohonan izin dan persetujuan admin
- `/api/logs` — riwayat scan dan penanganan alarm
- `/api/dashboard/summary`, `/api/reports/violations`
- `POST /api/rfid/scan`, `POST /api/devices/heartbeat` — perangkat memakai
  header `X-Device-Key`

## Perilaku

- Izin aktif jika status `disetujui` dan waktu saat ini di antara `valid_from`
  dan `valid_until`.
- UID RFID hanya boleh ditautkan ke satu aset.
- Alarm dapat ditandai sudah ditangani.
- Dashboard, monitoring, dan laporan memuat data dari backend.
- API key perangkat hanya ditampilkan sekali setelah perangkat dibuat.

## Struktur frontend

```text
src/
  components/   # layout dan komponen UI
  context/      # autentikasi dan sesi
  hooks/        # polling
  lib/          # format, env, dan status
  pages/        # halaman aplikasi
  services/     # client API dan layanan per resource
```
