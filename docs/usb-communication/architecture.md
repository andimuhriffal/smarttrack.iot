# Arsitektur Komunikasi USB — SmartTrack

```
ESP32 + MFRC522
  │  USB Serial 115200, JSON Lines (satu JSON per baris)
  ▼
Node.js USB Bridge (usb-bridge/, di komputer server)
  │  HTTP POST + header X-Device-Key
  ▼
Express API (backend/, port 5000)
  ▼
MySQL ──► React Dashboard (frontend/)
```

## Alur event RFID

1. Kartu ditempel ke MFRC522, ESP32 membaca UID dan membuat `event_id` unik.
2. Event disimpan dulu di LittleFS ESP32, lalu dikirim ke Bridge:
   `{"type":"RFID_SCAN","device_id":"ESP32-001","event_id":"EVT-...","uid":"A1B2C3D4","age_ms":120}`
3. Bridge memvalidasi JSON dan `device_id`, menyimpan event ke antrean
   persisten (`usb-bridge/data/queue.json`), lalu meneruskan ke
   `POST /api/devices/events`.
4. Backend memverifikasi token perangkat, mengecek `event_id` (idempoten:
   pengiriman ulang tidak membuat log ganda), memproses izin aset dengan
   aturan yang sama seperti jalur Wi-Fi lama, dan menyimpan ke MySQL.
5. Hanya setelah backend membalas sukses, Bridge mengirim ACK ke ESP32:
   `{"type":"ACK","event_id":"EVT-...","status":"SAVED","result":"diizinkan","action":{"led":"hijau","buzzer":"off"}}`
6. ESP32 menghapus event dari LittleFS dan menyalakan LED/buzzer sesuai `action`.

## Heartbeat dan status perangkat

ESP32 mengirim `{"type":"HEARTBEAT","device_id":"ESP32-001","pending":0}`
tiap 10 detik. Bridge meneruskannya ke `POST /api/devices/heartbeat`
beserta jumlah event di antreannya. Dashboard menampilkan:

- **Online** — heartbeat segar, tidak ada event menunggu.
- **Syncing** — ada event menunggu sinkronisasi di antrean Bridge.
- **Offline** — heartbeat berhenti lebih dari 30 detik. Ini bisa berarti
  USB terputus, listrik mati, Bridge berhenti, atau komputer server mati.
  Offline TIDAK otomatis berarti jamming.

## Waktu pemindaian

Tanpa Wi-Fi, ESP32 tidak punya jam dinding (NTP). ESP32 mengirim `age_ms`
(umur event saat dikirim); Bridge menghitung `scanned_at` dari jam komputer
server. Event yang tertahan lama di LittleFS lalu ESP32 restart akan tercatat
dengan waktu pengiriman, bukan waktu pemindaian asli.

## Pemulihan gangguan

| Gangguan | Perilaku |
|---|---|
| USB terputus | ESP32 tetap membaca, event menumpuk di LittleFS (maks 200), dikirim ulang saat tersambung. |
| Bridge berhenti | Sama seperti di atas; saat Bridge jalan lagi, event mengalir. |
| Backend/MySQL mati | Event tetap di antrean Bridge, retry exponential backoff 1–30 detik. ACK tidak dikirim sebelum tersimpan. |
| ACK hilang di tengah jalan | ESP32 mengirim ulang; backend mengenali `event_id` yang sama dan membalas duplikat tanpa log ganda. |

## Keamanan

- ESP32 tidak memakai Wi-Fi pada jalur ini; tidak ada fallback Wi-Fi otomatis.
- Bridge hanya membuka COM port yang dikonfigurasi/terdeteksi sebagai ESP32.
- API memakai token perangkat (`X-Device-Key`), hash SHA-256 di database.
- Token hanya ada di `usb-bridge/.env` (jangan commit ke Git).
- Arsitektur ini mengurangi ketergantungan pada radio Wi-Fi, bukan
  perlindungan mutlak terhadap serangan fisik. Lindungi akses fisik ke
  komputer server dan port USB.
