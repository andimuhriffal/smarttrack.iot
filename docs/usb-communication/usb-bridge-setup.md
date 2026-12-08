# Setup USB Bridge

## Menentukan COM Port

Windows: Device Manager > Ports (COM & LPT) > cari
"Silicon Labs CP210x" atau "USB-SERIAL CH340", catat nomor COM-nya.

Bridge mendeteksi ESP32 otomatis dari vendor ID chip USB-serial
(CP210x/CH340/native Espressif) bila `SERIAL_PORT` di `.env` kosong.
Isi `SERIAL_PORT=COM6` (sesuaikan) hanya bila deteksi otomatis salah
memilih perangkat lain. Nomor COM bisa berubah bila pindah colokan USB;
deteksi otomatis menangani itu, konfigurasi manual tidak.

## Konfigurasi (.env)

```
SERIAL_PORT=
SERIAL_BAUD_RATE=115200
API_BASE_URL=http://127.0.0.1:5000/api
DEVICE_ID=ESP32-001
DEVICE_CODE=DEV-GATE-01
DEVICE_API_KEY=<api key perangkat dari backend>
```

`DEVICE_API_KEY` adalah key perangkat yang sama dengan yang dulu dipakai
firmware Wi-Fi. Jangan commit `.env` ke Git.

## Menjalankan

```
cd usb-bridge
npm install   (sekali saja)
npm start
```

Log tampil di konsol dan tersimpan di `logs/bridge.log`.
Antrean event persisten ada di `data/queue.json` — jangan dihapus manual
selama masih ada event yang belum tersinkron.
