# Setup ESP32

1. Buka `ino/SmartTrack_USB/SmartTrack_USB.ino` di Arduino IDE.
2. Library yang dibutuhkan (Tools > Manage Libraries):
   - "MFRC522" oleh GithubCommunity
   - "ArduinoJson" oleh Benoit Blanchon (versi 6.x)
3. Tools > Board: **ESP32 Dev Module**.
   Tools > Partition Scheme: **Default 4MB with spiffs**
   (LittleFS dipakai untuk antrean event).
4. Pilih port COM ESP32, lalu Upload.
5. Setelah upload, **tutup Serial Monitor**. Satu COM port hanya bisa
   dipakai satu program; Bridge tidak akan bisa membuka port selama
   Serial Monitor terbuka.
6. Wiring sama seperti firmware Wi-Fi: MFRC522 SDA GPIO5, SCK 18, MOSI 23,
   MISO 19, RST 22, LED hijau 25, LED merah 26, buzzer 27, VCC 3.3V.
7. `DEVICE_ID` di firmware (`ESP32-001`) harus sama dengan `DEVICE_ID`
   di `usb-bridge/.env`.
