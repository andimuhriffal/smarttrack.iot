/*
 * ============================================================================
 * SmartTrack — Firmware RFID Gate (terintegrasi website + backend)
 * ESP32 WROOM 32D + MFRC522 + LED Hijau/Merah + Buzzer Alert
 * ============================================================================
 * ALUR MONITORING ASET:
 *  - Kartu/tag ditempel ke reader MFRC522 -> UID dibaca
 *  - UID dikirim ke backend lewat HTTP POST /api/rfid/scan
 *  - Backend memeriksa izin aset (hanya UID yang terdaftar) lalu
 *    mencatat hasilnya ke asset_logs (halaman Monitoring + Dashboard + Laporan)
 *  - Backend membalas {result, action} -> indikator menyala:
 *      diizinkan   -> LED hijau 2 detik (buzzer mati)
 *      ditolak     -> LED merah 2 detik + buzzer (izin tidak ada/kedaluwarsa)
 *      tidak dikenal -> DIABAIKAN: tanpa LED/buzzer dan tanpa dicatat
 *      koneksi gagal -> LED merah berkedip + buzzer pendek, UID disimpan
 *                       sementara (fail-closed, TIDAK pernah diizinkan
 *                       otomatis) lalu dikirim ulang saat WiFi pulih
 *  - Heartbeat tiap 10 detik ke POST /api/devices/heartbeat membuat
 *    status perangkat di website (halaman Perangkat) tetap "online"
 *    dan last_seen terbarui
 *  - Debounce 3 detik: UID yang sama dalam 3 detik diabaikan
 *  - Indikator LED/buzzer non-blocking (pakai millis) — reader tetap
 *    bisa membaca kartu berikutnya sementara indikator masih menyala
 *  - RxGain penerima 38 dB (di atas default 33 dB) untuk jangkauan
 *    sedikit lebih jauh; maksimal 48 dB justru merusak jarak (noise)
 *  - Waktu NTP (UTC) untuk field scanned_at
 *
 * WIRING (ESP32 WROOM 32D — board utama):
 *  MFRC522 3.3V -> 3V3 | GND -> GND | SDA(SS) -> GPIO5 | SCK -> GPIO18
 *  MOSI -> GPIO23 | MISO -> GPIO19 | RST -> GPIO22 | IRQ tidak dipakai
 *  LED Hijau -> GPIO25 | LED Merah -> GPIO26 | Buzzer -> GPIO27
 *  MFRC522 HANYA 3,3 V — jangan hubungkan ke 5 V / VIN.
 *  SPI memakai VSPI bawaan (SCK 18, MISO 19, MOSI 23).
 *
 * LIBRARY YANG HARUS DIINSTAL (Arduino IDE > Tools > Manage Libraries):
 *  1. "MFRC522" oleh GithubCommunity
 *  2. "ArduinoJson" oleh Benoit Blanchon — pilih versi 6.x
 *
 * CARA PAKAI:
 *  1. Isi WIFI_SSID dan WIFI_PASSWORD di bawah (WiFi yang sama dengan laptop).
 *  2. BACKEND_URL, DEVICE_CODE dan DEVICE_API_KEY sudah terisi sesuai
 *     backend yang berjalan di laptop (IP WiFi laptop saat ini).
 *     PERHATIAN: IP WiFi laptop bisa berubah kalau laptop tersambung
 *     ulang (DHCP). Kalau scan gagal tersambung, cek IP baru laptop
 *     dengan perintah ipconfig, lalu ubah BACKEND_URL.
 *  3. Pilih board di Tools > Board: "ESP32 Dev Module", dan
 *     Partition Scheme: "Default 4MB with spiffs" (bawaan) supaya
 *     LittleFS punya partisi untuk antrean offline.
 *  4. Upload, lalu buka Serial Monitor (115200) untuk melihat log.
 *  5. Daftarkan UID aset dulu di website (halaman Aset + RFID), dan
 *     buat izinnya (halaman Izin) — kalau tidak, scan aset tanpa izin
 *     hasilnya "ditolak" (tanpa_izin). UID yang bukan aset (mis. kartu
 *     identitas karyawan) diabaikan: tanpa alarm dan tanpa dicatat.
 *
 * PERANGKAT TERDAFTAR (backend, 2026-12-03):
 *  device_code: DEV-GATE-01 | lokasi: Gerbang Utama
 * ============================================================================
 */

#include <WiFi.h>
#include <HTTPClient.h>
#include <LittleFS.h>
#include <SPI.h>
#include <MFRC522.h>
#include <ArduinoJson.h>
#include <time.h>

// ======== PIN (sesuai wiring akhir + sketch test) ========
#define RFID_SS_PIN   5   // GPIO5  — SDA (SS) MFRC522 (VSPI)
#define RFID_RST_PIN  22  // GPIO22 — RST MFRC522
#define RFID_SCK_PIN  18  // GPIO18 — SCK
#define RFID_MISO_PIN 19  // GPIO19 — MISO
#define RFID_MOSI_PIN 23  // GPIO23 — MOSI
#define LED_HIJAU     25  // GPIO25
#define LED_MERAH     26  // GPIO26
#define BUZZER_PIN    27  // GPIO27

MFRC522 rfid(RFID_SS_PIN, RFID_RST_PIN);
WiFiClient client;

// ======== KONFIGURASI ========
const char* WIFI_SSID      = "Di Kaja Razaki";      // <-- ISI: nama WiFi (sama dengan laptop)
const char* WIFI_PASSWORD  = "athar2014";  // <-- ISI: password WiFi
// Alamat backend: IP WiFi laptop + port 5000 + /api
// (port 5000 sesuai backend; IP 192.168.1.36 adalah IP WiFi laptop
//  saat firmware ini dibuat — ubah kalau IP laptop berubah)
const char* BACKEND_URL    = "http://192.168.1.36:5000/api";
const char* DEVICE_CODE    = "DEV-GATE-01";   // sudah terdaftar di backend
const char* DEVICE_API_KEY = "4e31ea6d59f1189e99e50637d133ceea6588c71c282b9dc5"; // kunci perangkat (rahasia — jangan disebar)

const unsigned long DEBOUNCE_MS   = 3000;    // UID sama dalam 3 detik diabaikan
const unsigned long HEARTBEAT_MS  = 10000;   // lapor hidup tiap 10 detik (realtime)
const unsigned long RECONNECT_MS  = 10000;   // coba sambung WiFi tiap 10 detik
const char*         QUEUE_FILE    = "/queue.txt"; // antrean UID saat offline

// ======== VARIABEL GLOBAL ========
String lastUid = "";
unsigned long lastScanMs      = 0;

// State indikator non-blocking — LED/buzzer dimatikan oleh updateIndicators()
// di loop(), bukan dengan delay(), supaya reader tetap bisa membaca kartu
// berikutnya sementara indikator masih menyala (penting untuk orang berjalan).
unsigned long indicatorStart = 0;    // millis() saat indikator dinyalakan
unsigned long indicatorDuration = 0; // berapa lama LED menyala (ms); 0 = mati
int buzzerBeepsLeft = 0;             // jumlah bip buzzer yang tersisa
unsigned long buzzerNextToggle = 0;  // millis() untuk toggle buzzer berikutnya
bool buzzerOn = false;               // status buzzer saat ini
unsigned long lastHeartbeatMs = 0;
unsigned long lastReconnectMs = 0;
bool timeSynced = false;

// ======== SETUP ========
void setup() {
  Serial.begin(115200);
  delay(1000);

  Serial.println();
  Serial.println("================================");
  Serial.println("  SmartTrack RFID Gate — mulai");
  Serial.println("================================");

  pinMode(LED_HIJAU, OUTPUT);
  pinMode(LED_MERAH, OUTPUT);
  pinMode(BUZZER_PIN, OUTPUT);
  digitalWrite(LED_HIJAU, LOW);
  digitalWrite(LED_MERAH, LOW);
  digitalWrite(BUZZER_PIN, LOW);

  // Inisialisasi SPI ESP32 (VSPI, pin eksplisit seperti sketch test)
  SPI.begin(
    RFID_SCK_PIN,
    RFID_MISO_PIN,
    RFID_MOSI_PIN,
    RFID_SS_PIN
  );

  // Inisialisasi modul RFID
  rfid.PCD_Init();
  // Penguatan penerima (RxGain) 38 dB — satu tingkat di atas default
  // chip (33 dB), supaya jarak baca sedikit lebih jauh. PENTING:
  // PCD_SetAntennaGain mengharapkan nilai enum yang SUDAH digeser
  // (RxGain_38dB = 0x05<<4). Memanggilnya dengan angka mentah 0x07
  // justru mengeset gain ke 18 dB (MINIMUM) — itulah kenapa kartu
  // sempat harus ditempel untuk terbaca. Jangan pakai 0x07 mentah,
  // dan jangan pakai RxGain_max (48 dB) karena noise-nya merusak jarak.
  // Kalau masih kurang jauh coba RxGain_43dB; kalau memburuk kembali
  // ke RxGain_33dB (default).
  rfid.PCD_SetAntennaGain(rfid.RxGain_38dB);
  delay(100);

  Serial.println("[INFO] SPI Initialized");
  Serial.println("[INFO] RFID Reader Initialized");

  // Cek versi chip
  byte version = rfid.PCD_ReadRegister(
    MFRC522::VersionReg
  );

  Serial.print("[INFO] MFRC522 Version: 0x");
  Serial.println(version, HEX);

  if (version == 0x00 || version == 0xFF) {
    Serial.println("[ERROR] RFID Module Not Detected!");
    Serial.println("[CHECK] Wiring, power, and connections.");
  } else {
    Serial.println("[SUCCESS] RFID Module Detected!");
  }

  if (!LittleFS.begin()) {
    Serial.println("[WARN] LittleFS gagal dimulai — antrean offline tidak aktif.");
  } else {
    Serial.println("[INFO] LittleFS siap.");
  }

  connectWiFi();
  syncTime();

  // Kirim antrean lama (kalau ada UID tersimpan dari sebelum mati)
  if (WiFi.status() == WL_CONNECTED) {
    flushQueue();
  }

  Serial.println("--------------------------------");
  Serial.println("Siap — tempelkan kartu/tag ke reader.");
  Serial.println("--------------------------------");
}

// ======== LOOP UTAMA ========
void loop() {
  unsigned long now = millis();

  // Matikan LED/buzzer yang waktunya habis + jalankan pola bip.
  // Dipanggil di awal supaya tetap jalan walau loop() return lebih awal.
  updateIndicators();

  // 1. Jaga koneksi WiFi — coba sambung ulang tiap 10 detik kalau putus
  if (WiFi.status() != WL_CONNECTED) {
    if (now - lastReconnectMs >= RECONNECT_MS) {
      lastReconnectMs = now;
      connectWiFi();
    }
  }

  // 2. Heartbeat tiap 60 detik (hanya kalau WiFi tersambung)
  if (WiFi.status() == WL_CONNECTED && now - lastHeartbeatMs >= HEARTBEAT_MS) {
    lastHeartbeatMs = now;
    sendHeartbeat();
  }

  // 3. Cek kartu — kalau tidak ada kartu baru, kembali menunggu
  if (!rfid.PICC_IsNewCardPresent()) return;
  if (!rfid.PICC_ReadCardSerial()) return;

  Serial.println();
  Serial.println("================================");
  Serial.println("       RFID CARD DETECTED");
  Serial.println("================================");

  // Tampilkan UID (format baca, spasi) — seperti sketch test
  Serial.print("UID HEX : ");
  for (byte i = 0; i < rfid.uid.size; i++) {
    if (rfid.uid.uidByte[i] < 0x10) {
      Serial.print("0");
    }
    Serial.print(rfid.uid.uidByte[i], HEX);
    if (i < rfid.uid.size - 1) {
      Serial.print(" ");
    }
  }
  Serial.println();

  // Tampilkan panjang UID
  Serial.print("UID SIZE: ");
  Serial.print(rfid.uid.size);
  Serial.println(" Bytes");

  // Tampilkan tipe kartu
  MFRC522::PICC_Type piccType =
    rfid.PICC_GetType(rfid.uid.sak);

  Serial.print("CARD TYPE: ");
  Serial.println(
    rfid.PICC_GetTypeName(piccType)
  );

  Serial.println("================================");

  // UID format ringkas untuk API, misal A1B2C3D4 (tanpa spasi)
  String uid = uidToString();
  rfid.PICC_HaltA();
  rfid.PCD_StopCrypto1();

  // 4. Debounce — UID yang sama dalam 3 detik diabaikan
  if (uid == lastUid && (now - lastScanMs) < DEBOUNCE_MS) {
    Serial.println("[INFO] Scan sama dalam 3 detik — diabaikan.");
    return;
  }
  lastUid = uid;
  lastScanMs = now;

  // 5. Kirim ke backend, atau simpan ke antrean kalau tidak ada koneksi
  if (WiFi.status() == WL_CONNECTED) {
    if (!sendScan(uid, getISOTimestamp(), false)) {
      // Gagal terkirim (backend tidak merespons / HTTP error):
      // simpan ke antrean + indikator gangguan (fail-closed)
      saveToQueue(uid);
      indicateGangguan();
    } else {
      // Berhasil — coba kirim antrean lama yang mungkin masih tersimpan
      flushQueue();
    }
  } else {
    Serial.println("[WARN] WiFi putus — UID disimpan ke antrean (fail-closed).");
    saveToQueue(uid);
    indicateGangguan();
  }
}

// ======== WIFI ========
void connectWiFi() {
  Serial.print("Menghubungkan ke WiFi ");
  Serial.print(WIFI_SSID);
  Serial.print(" ... ");
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);

  unsigned long start = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - start < 15000) {
    delay(500);
    Serial.print(".");
  }
  Serial.println();

  if (WiFi.status() == WL_CONNECTED) {
    Serial.print("WiFi tersambung, IP perangkat: ");
    Serial.println(WiFi.localIP());
  } else {
    Serial.println("WiFi GAGAL tersambung — akan dicoba lagi 10 detik lagi.");
  }
}

// ======== WAKTU (NTP) ========
void syncTime() {
  // Zona waktu 0 (UTC) supaya scanned_at berformat ...Z seperti contoh API
  configTime(0, 0, "pool.ntp.org", "time.nist.gov");
  Serial.print("Sinkronisasi waktu NTP ... ");
  unsigned long start = millis();
  while (time(nullptr) < 1700000000 && millis() - start < 10000) {
    delay(500);
  }
  if (time(nullptr) >= 1700000000) {
    timeSynced = true;
    Serial.println("berhasil.");
  } else {
    Serial.println("GAGAL — scanned_at akan dikosongkan.");
  }
}

// Kembalikan waktu sekarang format ISO-8601 UTC, misal 2026-12-01T10:00:00Z.
// Kalau waktu belum tersinkron, kembalikan string kosong.
String getISOTimestamp() {
  if (!timeSynced) return "";
  time_t now = time(nullptr);
  struct tm tmNow;
  gmtime_r(&now, &tmNow);
  char buf[25];
  strftime(buf, sizeof(buf), "%Y-%m-%dT%H:%M:%SZ", &tmNow);
  return String(buf);
}

// ======== UID -> STRING ========
// Ubah byte UID menjadi string heksadesimal huruf besar tanpa spasi,
// misal {0xA1, 0xB2, 0xC3, 0xD4} -> "A1B2C3D4" (sesuai format di database).
String uidToString() {
  String s = "";
  for (byte i = 0; i < rfid.uid.size; i++) {
    if (rfid.uid.uidByte[i] < 0x10) s += "0";
    s += String(rfid.uid.uidByte[i], HEX);
  }
  s.toUpperCase();
  return s;
}

// ======== KIRIM HASIL SCAN KE BACKEND ========
// Mengirim POST /api/rfid/scan dengan body:
//   { "device_code": "DEV-GATE-01", "rfid_uid": "A1B2C3D4",
//     "scanned_at": "2026-12-01T10:00:00Z" }
// dan header X-Device-Key.
// Mengembalikan true kalau backend merespons HTTP 200 dengan hasil
// validasi. "diizinkan"/"ditolak" tercatat di log backend,
// sedangkan "tidak dikenal" tidak dicatat (diabaikan). False
// kalau koneksi gagal / HTTP error / respons tak dikenal
// (UID lalu masuk antrean offline).
bool sendScan(String uid, String scannedAt, bool fromQueue) {
  StaticJsonDocument<256> req;
  req["device_code"] = DEVICE_CODE;
  req["rfid_uid"] = uid;
  req["scanned_at"] = scannedAt;
  String body;
  serializeJson(req, body);

  HTTPClient http;
  http.begin(client, String(BACKEND_URL) + "/rfid/scan");
  http.addHeader("Content-Type", "application/json");
  http.addHeader("X-Device-Key", DEVICE_API_KEY);
  http.setTimeout(5000);

  Serial.print("POST /rfid/scan (UID ");
  Serial.print(uid);
  if (fromQueue) Serial.print(", dari antrean");
  Serial.println(") ...");

  int code = http.POST(body);

  if (code == 200) {
    String payload = http.getString();
    http.end();
    return handleScanResult(payload);
  }

  if (code == 401) {
    Serial.println("API key DITOLAK (401) — periksa DEVICE_API_KEY dan device_code.");
    http.end();
    return false;
  }

  Serial.print("POST /rfid/scan gagal, kode HTTP: ");
  Serial.println(code);
  http.end();
  return false;
}

// Baca hasil validasi dari backend dan nyalakan indikator.
// Respons diizinkan:  {"result":"diizinkan", "action":{"led":"hijau","buzzer":"off"}}
// Respons ditolak:    {"result":"ditolak",   "action":{"led":"merah","buzzer":"on"}}
// Respons tak dikenal:{"result":"tidak dikenal", "action":{"led":"off","buzzer":"off"}}
//                     (diabaikan: tanpa LED/buzzer dan tanpa dicatat)
bool handleScanResult(String payload) {
  StaticJsonDocument<512> res;
  DeserializationError err = deserializeJson(res, payload);
  if (err) {
    Serial.print("Respons backend tidak bisa dibaca sebagai JSON: ");
    Serial.println(err.c_str());
    return false;
  }

  const char* result = res["result"] | "unknown";
  Serial.print("Hasil validasi: ");
  Serial.println(result);

  if (res["asset"]["asset_name"]) {
    Serial.print("Aset: ");
    Serial.println(res["asset"]["asset_name"].as<const char*>());
  }
  if (res["reason"]) {
    Serial.print("Alasan: ");
    Serial.println(res["reason"].as<const char*>());
  }

  // Indikator mengikuti field action dari backend; kalau tidak ada,
  // jatuh kembali ke pemetaan dari result. UID tak dikenal (led
  // "off") DIABAIKAN: tanpa LED dan tanpa buzzer, supaya kartu
  // identitas karyawan yang lewat tidak memicu alarm terus-menerus.
  String led = res["action"]["led"] | "";
  if (led == "hijau") {
    indicateDiizinkan();
  } else if (led == "merah") {
    indicateDitolak();
  } else if (led == "off") {
    indicateAbaikan();
  } else if (String(result) == "diizinkan") {
    indicateDiizinkan();
  } else if (String(result) == "tidak dikenal" || String(result) == "tak_dikenal") {
    indicateAbaikan();
  } else {
    indicateDitolak();
  }
  return true;
}

// ======== HEARTBEAT ========
// Memberi tahu backend bahwa perangkat masih hidup (update last_seen
// dan status online — terlihat di halaman Perangkat pada website).
void sendHeartbeat() {
  StaticJsonDocument<128> req;
  req["device_code"] = DEVICE_CODE;
  String body;
  serializeJson(req, body);

  HTTPClient http;
  http.begin(client, String(BACKEND_URL) + "/devices/heartbeat");
  http.addHeader("Content-Type", "application/json");
  http.addHeader("X-Device-Key", DEVICE_API_KEY);
  http.setTimeout(5000);

  int code = http.POST(body);
  Serial.print("Heartbeat -> HTTP ");
  Serial.println(code);
  if (code == 401) {
    Serial.println("Heartbeat DITOLAK (401) — periksa DEVICE_API_KEY.");
  }
  http.end();
}

// ======== ANTREAN OFFLINE (LittleFS) ========
// Satu baris per UID: "UID,2026-12-01T10:00:00Z"
void saveToQueue(String uid) {
  File f = LittleFS.open(QUEUE_FILE, "a");
  if (!f) {
    Serial.println("Gagal membuka file antrean!");
    return;
  }
  f.println(uid + "," + getISOTimestamp());
  f.close();
  Serial.println("UID disimpan ke antrean offline.");
}

// Coba kirim semua UID yang tersimpan; yang gagal tetap di antrean.
void flushQueue() {
  if (!LittleFS.exists(QUEUE_FILE)) return;

  File f = LittleFS.open(QUEUE_FILE, "r");
  if (!f) return;

  String lines[20];  // maksimal 20 antrean sekali jalan (cukup untuk prototipe)
  int count = 0;
  while (f.available() && count < 20) {
    String line = f.readStringUntil('\n');
    line.trim();
    if (line.length() > 0) lines[count++] = line;
  }
  f.close();
  if (count == 0) {
    LittleFS.remove(QUEUE_FILE);
    return;
  }

  Serial.print("Mengirim ulang antrean offline (");
  Serial.print(count);
  Serial.println(" UID) ...");
  LittleFS.remove(QUEUE_FILE);  // tulis ulang hanya yang gagal

  for (int i = 0; i < count; i++) {
    int comma = lines[i].indexOf(',');
    String uid = (comma > 0) ? lines[i].substring(0, comma) : lines[i];
    String ts  = (comma > 0) ? lines[i].substring(comma + 1) : "";
    if (!sendScan(uid, ts, true)) {
      saveToQueue(uid);  // gagal lagi — simpan kembali
    }
    delay(200);
  }
}

// ======== INDIKATOR (LED + BUZZER) ========
void beep(int times, int ms) {
  for (int i = 0; i < times; i++) {
    digitalWrite(BUZZER_PIN, HIGH);
    delay(ms);
    digitalWrite(BUZZER_PIN, LOW);
    if (i < times - 1) delay(ms);
  }
}

// Diizinkan: LED hijau menyala 2 detik, buzzer mati. Non-blocking:
// LED dimatikan oleh updateIndicators() di loop(), jadi reader langsung
// siap membaca kartu berikutnya (penting untuk orang yang berjalan).
void indicateDiizinkan() {
  digitalWrite(LED_MERAH, LOW);
  digitalWrite(BUZZER_PIN, LOW);
  buzzerOn = false;
  buzzerBeepsLeft = 0;
  digitalWrite(LED_HIJAU, HIGH);
  indicatorStart = millis();
  indicatorDuration = 2000;
}

// Ditolak (aset tanpa izin / izin kedaluwarsa): LED merah 2 detik +
// buzzer 2x bip pendek. Non-blocking: pola bip dijalankan
// updateIndicators() di loop().
void indicateDitolak() {
  digitalWrite(LED_HIJAU, LOW);
  digitalWrite(BUZZER_PIN, LOW);
  digitalWrite(LED_MERAH, HIGH);
  indicatorStart = millis();
  indicatorDuration = 2000;
  buzzerBeepsLeft = 2;
  buzzerOn = false;
  buzzerNextToggle = millis();  // bip pertama segera
}

// UID tak dikenal: DIABAIKAN — semua indikator mati, tanpa bunyi.
// (Dipanggil saat backend membalas led "off" / result "tidak dikenal".)
// Juga membersihkan state indikator sebelumnya.
void indicateAbaikan() {
  digitalWrite(LED_HIJAU, LOW);
  digitalWrite(LED_MERAH, LOW);
  digitalWrite(BUZZER_PIN, LOW);
  indicatorDuration = 0;
  buzzerBeepsLeft = 0;
  buzzerOn = false;
}

// Dipanggil setiap putaran loop(): mematikan LED setelah durasinya habis
// dan menjalankan pola bip buzzer tanpa delay(). Pakai selisih millis()
// supaya tahan overflow (setelah ~49 hari menyala terus).
void updateIndicators() {
  unsigned long now = millis();
  if (indicatorDuration != 0 && (now - indicatorStart >= indicatorDuration)) {
    digitalWrite(LED_HIJAU, LOW);
    digitalWrite(LED_MERAH, LOW);
    indicatorDuration = 0;
  }
  if (buzzerBeepsLeft > 0) {
    if ((long)(now - buzzerNextToggle) >= 0) {
      if (buzzerOn) {
        digitalWrite(BUZZER_PIN, LOW);
        buzzerOn = false;
        buzzerBeepsLeft--;
        buzzerNextToggle = now + 150;
      } else {
        digitalWrite(BUZZER_PIN, HIGH);
        buzzerOn = true;
        buzzerNextToggle = now + 150;
      }
    }
  } else if (buzzerOn) {
    digitalWrite(BUZZER_PIN, LOW);
    buzzerOn = false;
  }
}

// Gangguan (koneksi gagal — fail-closed): LED merah berkedip 3x cepat
// + 1 bunyi pendek. Pengeluaran TIDAK diizinkan otomatis.
void indicateGangguan() {
  digitalWrite(LED_HIJAU, LOW);
  for (int i = 0; i < 3; i++) {
    digitalWrite(LED_MERAH, HIGH);
    delay(150);
    digitalWrite(LED_MERAH, LOW);
    delay(150);
  }
  beep(1, 200);
}
