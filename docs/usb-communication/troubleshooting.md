# Troubleshooting

**Bridge: "ESP32 tidak terdeteksi"**
- Cek kabel USB (harus kabel data, bukan charge-only) dan colokan.
- Cek Device Manager: perangkat muncul sebagai COM port? Bila tidak,
  instal driver CP210x/CH340 sesuai chip board.
- Pastikan Serial Monitor Arduino IDE tertutup.
- Bila ada perangkat serial lain, isi `SERIAL_PORT` manual di `.env`.

**Bridge: "Gagal membuka COMx: Access denied"**
Port sedang dipakai program lain (Serial Monitor, aplikasi lain).
Tutup program itu; Bridge reconnect otomatis tiap 3 detik.

**Event masuk antrean tapi tidak terkirim (retry terus)**
Backend/MySQL mati atau `API_BASE_URL` salah. Cek `http://127.0.0.1:5000/health`
di browser komputer server. Event aman di `data/queue.json` dan terkirim
sendiri setelah backend pulih.

**Backend membalas 401**
`DEVICE_API_KEY` di `usb-bridge/.env` tidak cocok dengan perangkat
`DEVICE_CODE`. Perangkat baru bisa didaftarkan dari halaman Perangkat di
dashboard (API key hanya ditampilkan sekali saat dibuat).

**Kartu ditempel, tidak ada reaksi LED**
- UID belum terdaftar sebagai aset: memang diabaikan (tanpa LED/log).
  Daftarkan lewat Manajemen Aset > Scan Kartu.
- Aset terdaftar tapi tanpa izin aktif: LED merah + buzzer (ditolak).
- Cek log Bridge: event diterima? ACK terkirim?

**Dashboard menampilkan Offline**
Heartbeat berhenti > 30 detik: USB terputus, Bridge berhenti, atau ESP32
mati. Bukan otomatis berarti jamming. Cek kabel dan jendela Bridge.

**Dashboard menampilkan Syncing terus**
Ada event di antrean Bridge yang belum terkonfirmasi backend, biasanya
karena backend/MySQL mati. Pulihkan backend; antrean terkirim otomatis.
