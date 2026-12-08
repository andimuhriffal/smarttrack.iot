# API Perangkat (USB Bridge)

Semua endpoint perangkat memakai header `X-Device-Key: <api key>` dan
`device_code` perangkat terdaftar (mis. `DEV-GATE-01`).

## POST /api/devices/events

Menerima satu event pemindaian dari Bridge. Idempoten berdasarkan `event_id`.

Request:
```json
{
  "device_code": "DEV-GATE-01",
  "event_id": "EVT-ESP32-001-1a2b3c-1",
  "uid": "A1B2C3D4",
  "scanned_at": "2026-12-08T03:58:08.000Z"
}
```

Respons sukses (201, event baru):
```json
{
  "success": true,
  "event_id": "EVT-ESP32-001-1a2b3c-1",
  "duplicate": false,
  "result": "diizinkan",
  "reason": null,
  "asset": { "id": 8, "asset_code": "LTP-001", "asset_name": "Laptop" },
  "action": { "led": "hijau", "buzzer": "off" },
  "message": "Event berhasil disimpan"
}
```

Respons duplikat (200): `duplicate: true`, `result` dan `action` sama
dengan pemrosesan pertama, tidak ada log baru. Bridge tetap mengirim ACK
agar ESP32 berhenti mengirim ulang.

`result` bisa `diizinkan`, `ditolak`, atau `tidak dikenal` (UID bukan aset
terdaftar: diabaikan, tidak dicatat, LED/buzzer mati — kecuali saat sesi
Scan Kartu aktif, LED hijau sebagai konfirmasi pendaftaran).

Kode error: 400 field wajib kosong, 401 API key ditolak, 500 server/MySQL
bermasalah (Bridge akan retry; jangan ACK).

## POST /api/devices/heartbeat

```json
{ "device_code": "DEV-GATE-01", "pending_events": 0 }
```

Memperbarui `last_seen`, status online, dan jumlah event menunggu
sinkronisasi (untuk status Syncing di dashboard).

## POST /api/rfid/scan (jalur Wi-Fi lama)

Masih tersedia untuk kompatibilitas firmware lama; aturan izinnya sama
persis karena memakai inti pemrosesan yang sama.
