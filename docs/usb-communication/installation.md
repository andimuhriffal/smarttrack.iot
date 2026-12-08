# Instalasi

Prasyarat: Node.js 18+ (sudah ada untuk backend/frontend), MySQL (Laragon),
Arduino IDE untuk upload firmware.

1. Backend dan frontend seperti biasa:
   - MySQL jalan (Laragon Start).
   - Backend: `cd backend && npm start` (port 5000).
   - Frontend: `cd frontend && npm run dev`.
2. USB Bridge:
   ```
   cd usb-bridge
   npm install
   copy .env.example .env   (lalu isi DEVICE_API_KEY)
   npm start
   ```
   Atau dobel-klik `Start-USB-Bridge.bat` di root project.
3. Firmware ESP32: lihat `esp32-setup.md`.
4. Colok ESP32 via USB, pastikan Bridge menampilkan
   `Serial tersambung: COMx @ 115200 baud`, lalu tempel kartu ke reader.
