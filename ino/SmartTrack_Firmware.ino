/*
 * ============================================================================
 * SmartTrack — Firmware RFID Gate
 * NodeMCU ESP8266 + MFRC522 + LED Hijau/Merah + Buzzer Alert
 * ============================================================================
 * FUNGSI:
 *  - Membaca UID tag RFID yang ditempel ke reader MFRC522
 *  - Mengirim UID ke backend lewat HTTP POST /rfid/scan
 *  - Menyalakan indikator sesuai hasil dari backend:
 *      diizinkan   -> LED hijau menyala (2 detik)
 *      ditolak     -> LED merah + buzzer (2 detik)
 *      tak dikenal -> LED merah + buzzer (2 detik)
 *      koneksi gagal -> LED merah berkedip + buzzer pendek, UID disimpan
 *                       sementara (fail-closed, TIDAK pernah diizinkan
 *                       otomatis) lalu dikirim ulang saat WiFi pulih
 *  - Debounce 3 detik: UID yang sama dalam 3 detik diabaikan
 *  - Sinkron waktu NTP (untuk field scanned_at)
 *  - Heartbeat tiap 60 detik ke POST /devices/heartbeat
 *
 * WIRING (NodeMCU ESP8266 — sesuai Lampiran B briefing v2.0):
 *  MFRC522 3.3V -> 3V3 | GND -> GND | SDA(SS) -> D8  | SCK -> D5
 *  MOSI -> D7 | MISO -> D6 | RST -> D3 | IRQ tidak dipakai
 *  LED Hijau -> D1 (via resistor ~220 ohm ke GND)
 *  LED Merah -> D2 (via resistor ~220 ohm ke GND)
 *  Buzzer Alert -> D0 (buzzer aktif 3,3 V)
 *  MFRC522 HANYA 3,3 V — jangan hubungkan ke 5 V / VIN.
 *  Varian ESP32 WROOM 32D juga didukung (lihat PILIH BOARD di bawah):
 *  SDA -> GPIO5, SCK -> GPIO18, MOSI -> GPIO23, MISO -> GPIO19,
 *  RST -> GPIO22, LED Hijau -> GPIO25, LED Merah -> GPIO26,
 *  Buzzer -> GPIO27.
 *
 * LIBRARY YANG HARUS DIINSTAL (Arduino IDE > Tools > Manage Libraries):
 *  1. "MFRC522" oleh GithubCommunity
 *  2. "ArduinoJson" oleh Benoit Blanchon — pilih versi 6.x
 *
 * CARA PAKAI:
 *  1. Isi bagian KONFIGURASI di bawah (WiFi, alamat backend, device).
 *  2. Pilih board di Tools > Board (NodeMCU 1.0 / ESP32 Dev Module).
 *  3. Upload, lalu buka Serial Monitor (115200) untuk melihat log.
 *  4. Uji dulu dengan contoh DumpInfo dari library MFRC522 sebelum
 *     merangkai penuh — pastikan reader terbaca.
 *  5. Daftarkan perangkat dulu lewat dashboard/backend (POST /devices)
 *     untuk mendapatkan DEVICE_API_KEY (hanya ditampilkan sekali).
 *
 * CATATAN:
 *  - BACKEND_URL memakai IP LAN laptop (bukan localhost), karena
 *    perangkat dan laptop terhubung lewat WiFi yang sama.
 *    Cari IP laptop di Windows dengan perintah: ipconfig
 *  - Kode ini menutupi backlog US-07, US-08, US-09 (Epic Firmware).
 * ============================================================================
 */

// ======== PILIH BOARD (hapus komentar pada salah satu) ========
#define BOARD_ESP8266
// #define BOARD_ESP32

// ======== INCLUDE ========
#ifdef BOARD_ESP8266
  #include <ESP8266WiFi.h>
  #include <ESP8266HTTPClient.h>
  #include <LittleFS.h>
#elif defined(BOARD_ESP32)
  #include <WiFi.h>
  #include <HTTPClient.h>
  #include <LittleFS.h>
#endif
#include <SPI.h>
#include <MFRC522.h>
#include <ArduinoJson.h>
#include <time.h>

// ======== PIN (sesuai board yang dipilih) ========
#ifdef BOARD_ESP8266
  #define SS_PIN     D8   // GPIO15 — SDA (SS) MFRC522
  #define RST_PIN    D3   // GPIO0  — RST MFRC522
  #define LED_HIJAU  D1   // GPIO5
  #define LED_MERAH  D2   // GPIO4
  #define BUZZER_PIN D0   // GPIO16
#elif defined(BOARD_ESP32)
  #define SS_PIN     5
  #define RST_PIN    22
  #define LED_HIJAU  25
  #define LED_MERAH  26
  #define BUZZER_PIN 27
#endif

// ======== KONFIGURASI — ISI BAGIAN INI DULU ========
const char* WIFI_SSID      = "NAMA_WIFI_KAMU";
const char* WIFI_PASSWORD  = "PASSWORD_WIFI_KAMU";
// Alamat backend: IP LAN laptop + port 3000 + /api (contoh di bawah
// memakai 192.168.1.100 — GANTI dengan IP laptop kamu, lihat ipconfig)
const char* BACKEND_URL    = "http://192.168.1.100:3000/api";
const char* DEVICE_CODE    = "DEV-GATE-01";   // harus sama dengan yang didaftarkan di backend
const char* DEVICE_API_KEY = "ISI_API_KEY_PERANGKAT"; // dari POST /devices (sekali saja)

const unsigned long DEBOUNCE_MS   = 3000;    // UID sama dalam 3 detik diabaikan
const unsigned long HEARTBEAT_MS  = 60000;   // lapor hidup tiap 60 detik
const unsigned long RECONNECT_MS  = 10000;   // coba sambung WiFi tiap 10 detik
const char*         QUEUE_FILE    = "/queue.txt"; // antrean UID saat offline

// ======== VARIABEL GLOBAL ========
MFRC522 rfid(SS_PIN, RST_PIN);
WiFiClient client;

String lastUid = "";
unsigned long lastScanMs      = 0;
unsigned long lastHeartbeatMs = 0;
unsigned long lastReconnectMs = 0;
bool timeSynced = false;

// ======== SETUP ========
void setup() {
  Serial.begin(115200);
  delay(500);
  Serial.println();
  Serial.println("=== SmartTrack RFID Gate — mulai ===");

  pinMode(LED_HIJAU, OUTPUT);
  pinMode(LED_MERAH, OUTPUT);
  pinMode(BUZZER_PIN, OUTPUT);
  digitalWrite(LED_HIJAU, LOW);
  digitalWrite(LED_MERAH, LOW);
  digitalWrite(BUZZER_PIN, LOW);

  SPI.begin();
  rfid.PCD_Init();
  Serial.print("MFRC522: ");
  rfid.PCD_DumpVersionToSerial();  // tampilkan versi firmware reader

  if (!LittleFS.begin()) {
    Serial.println("LittleFS gagal dimulai — antrean offline tidak aktif.");
  } else {
    Serial.println("LittleFS siap.");
  }

  connectWiFi();
  syncTime();

  // Kirim antrean lama (kalau ada UID tersimpan dari sebelum mati)
  if (WiFi.status() == WL_CONNECTED) {
    flushQueue();
  }
  Serial.println("Siap — tempelkan kartu/tag ke reader.");
}

// ======== LOOP UTAMA ========
void loop() {
  unsigned long now = millis();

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

  String uid = uidToString();
  rfid.PICC_HaltA();
  rfid.PCD_StopCrypto1();

  Serial.print("Kartu terdeteksi, UID: ");
  Serial.println(uid);

  // 4. Debounce — UID yang sama dalam 3 detik diabaikan
  if (uid == lastUid && (now - lastScanMs) < DEBOUNCE_MS) {
    Serial.println("Scan sama dalam 3 detik — diabaikan.");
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
    Serial.println("WiFi putus — UID disimpan ke antrean (fail-closed).");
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
// misal {0xA1, 0xB2, 0xC3, 0xD4} -> "A1B2C3D4" (sesuai contoh API).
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
// Mengirim POST /rfid/scan dengan body:
//   { "device_code": "DEV-GATE-01", "rfid_uid": "A1B2C3D4",
//     "scanned_at": "2026-12-01T10:00:00Z" }
// dan header X-Device-Key.
// Mengembalikan true kalau backend merespons HTTP 200 dengan hasil
// validasi; false kalau koneksi gagal / HTTP error / respons tak dikenal.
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
// Respons tak dikenal:{"result":"tak_dikenal","asset":null, ...}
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
  // jatuh kembali ke pemetaan dari result.
  String led = res["action"]["led"] | "";
  if (led == "hijau") {
    indicateDiizinkan();
  } else if (led == "merah") {
    indicateDitolak();
  } else if (String(result) == "diizinkan") {
    indicateDiizinkan();
  } else {
    indicateDitolak();
  }
  return true;
}

// ======== HEARTBEAT ========
// Memberi tahu backend bahwa perangkat masih hidup (update last_seen).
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

// Diizinkan: LED hijau menyala 2 detik, buzzer mati.
void indicateDiizinkan() {
  digitalWrite(LED_MERAH, LOW);
  digitalWrite(BUZZER_PIN, LOW);
  digitalWrite(LED_HIJAU, HIGH);
  delay(2000);
  digitalWrite(LED_HIJAU, LOW);
}

// Ditolak / tak dikenal: LED merah menyala 2 detik + buzzer 2 kali.
void indicateDitolak() {
  digitalWrite(LED_HIJAU, LOW);
  digitalWrite(LED_MERAH, HIGH);
  beep(2, 150);
  delay(2000);
  digitalWrite(LED_MERAH, LOW);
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
