#include <WiFi.h>
#include <HTTPClient.h>
#include <LittleFS.h>
#include <SPI.h>
#include <MFRC522.h>
#include <ArduinoJson.h>
#include <time.h>

// =====================================================
//  SMARTTRACK RFID GATE
//  ESP32 + MFRC522 + LED + BUZZER + BACKEND API
// =====================================================


// =====================================================
// 1. KONFIGURASI PIN
// =====================================================

#define RFID_SS_PIN 5
#define RFID_RST_PIN 22
#define RFID_SCK_PIN 18
#define RFID_MISO_PIN 19
#define RFID_MOSI_PIN 23

#define LED_HIJAU 25
#define LED_MERAH 26
#define BUZZER_PIN 27


// =====================================================
// 2. OBJEK PERANGKAT
// =====================================================

MFRC522 rfid(RFID_SS_PIN, RFID_RST_PIN);
WiFiClient client;


// =====================================================
// 3. KONFIGURASI WIFI DAN BACKEND
// =====================================================

const char* WIFI_SSID = "Di Kaja Razaki";

// Masukkan password WiFi Anda
const char* WIFI_PASSWORD = "athar2014";

// URL backend
const char* BACKEND_URL = "http://192.168.1.36:5000/api";

// Identitas perangkat
const char* DEVICE_CODE = "DEV-GATE-01";

// Masukkan API Key perangkat yang masih aktif
const char* DEVICE_API_KEY = "4e31ea6d59f1189e99e50637d133ceea6588c71c282b9dc5";


// =====================================================
// 4. KONFIGURASI SISTEM
// =====================================================

const unsigned long DEBOUNCE_MS = 3000;
const unsigned long HEARTBEAT_MS = 10000;
const unsigned long RECONNECT_MS = 10000;

const char* QUEUE_FILE = "/queue.txt";


// =====================================================
// 5. VARIABEL GLOBAL
// =====================================================

// RFID
String lastUid = "";
unsigned long lastScanMs = 0;

// LED
unsigned long indicatorStart = 0;
unsigned long indicatorDuration = 0;

// WiFi
unsigned long lastHeartbeatMs = 0;
unsigned long lastReconnectMs = 0;

// Waktu NTP
bool timeSynced = false;

// LittleFS
bool littleFsReady = false;


// =====================================================
// 6. KONTROL BUZZER
// =====================================================

enum BuzzerPattern {
  BUZZER_NONE,
  BUZZER_ALLOWED,
  BUZZER_DENIED,
  BUZZER_ERROR
};

BuzzerPattern currentBuzzerPattern = BUZZER_NONE;

uint8_t buzzerStep = 0;

unsigned long buzzerNextAction = 0;


// =====================================================
// 7. SETUP
// =====================================================

void setup() {

  Serial.begin(115200);
  delay(1000);

  Serial.println();
  Serial.println("================================");
  Serial.println("    SMARTTRACK RFID GATE");
  Serial.println("================================");

  // Inisialisasi LED dan buzzer
  pinMode(LED_HIJAU, OUTPUT);
  pinMode(LED_MERAH, OUTPUT);
  pinMode(BUZZER_PIN, OUTPUT);

  digitalWrite(LED_HIJAU, LOW);
  digitalWrite(LED_MERAH, LOW);
  digitalWrite(BUZZER_PIN, LOW);


  // Inisialisasi SPI ESP32
  SPI.begin(
    RFID_SCK_PIN,
    RFID_MISO_PIN,
    RFID_MOSI_PIN,
    RFID_SS_PIN);


  // Inisialisasi RFID
  rfid.PCD_Init();

  rfid.PCD_SetAntennaGain(
    rfid.RxGain_38dB);

  delay(100);

  Serial.println("[INFO] SPI Initialized");
  Serial.println("[INFO] RFID Reader Initialized");


  // Pemeriksaan modul RFID
  byte version = rfid.PCD_ReadRegister(
    MFRC522::VersionReg);

  Serial.print("[INFO] MFRC522 Version: 0x");
  Serial.println(version, HEX);

  if (version == 0x00 || version == 0xFF) {

    Serial.println("[ERROR] RFID Module Not Detected!");

  } else {

    Serial.println("[SUCCESS] RFID Module Detected!");
  }


  // Inisialisasi LittleFS
  if (!LittleFS.begin()) {

    Serial.println("[WARN] LittleFS gagal dimulai.");

    littleFsReady = false;

  } else {

    Serial.println("[INFO] LittleFS siap.");

    littleFsReady = true;
  }


  // Koneksi WiFi
  connectWiFi();


  // Sinkronisasi waktu
  syncTime();


  // Kirim antrean offline jika ada
  if (WiFi.status() == WL_CONNECTED) {

    flushQueue();
  }


  Serial.println("--------------------------------");
  Serial.println("SMARTTRACK SIAP DIGUNAKAN");
  Serial.println("Tempelkan kartu RFID...");
  Serial.println("--------------------------------");
}


// =====================================================
// 8. LOOP UTAMA
// =====================================================

void loop() {

  unsigned long now = millis();


  // Update LED dan buzzer
  updateIndicators();


  // -------------------------------------------------
  // WIFI RECONNECT
  // -------------------------------------------------

  if (WiFi.status() != WL_CONNECTED) {

    if (now - lastReconnectMs >= RECONNECT_MS) {

      lastReconnectMs = now;

      connectWiFi();
    }
  }


  // -------------------------------------------------
  // HEARTBEAT
  // -------------------------------------------------

  if (
    WiFi.status() == WL_CONNECTED && now - lastHeartbeatMs >= HEARTBEAT_MS) {

    lastHeartbeatMs = now;

    sendHeartbeat();
  }


  // -------------------------------------------------
  // DETEKSI KARTU RFID
  // -------------------------------------------------

  if (!rfid.PICC_IsNewCardPresent()) {
    return;
  }

  if (!rfid.PICC_ReadCardSerial()) {
    return;
  }


  Serial.println();
  Serial.println("================================");
  Serial.println("       RFID CARD DETECTED");
  Serial.println("================================");


  // Tampilkan UID HEX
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


  // Tampilkan ukuran UID
  Serial.print("UID SIZE: ");
  Serial.print(rfid.uid.size);
  Serial.println(" Bytes");


  // Tampilkan tipe kartu
  MFRC522::PICC_Type piccType =
    rfid.PICC_GetType(rfid.uid.sak);

  Serial.print("CARD TYPE: ");

  Serial.println(
    rfid.PICC_GetTypeName(piccType));


  Serial.println("================================");


  // Ambil UID
  String uid = uidToString();


  // Hentikan komunikasi RFID
  rfid.PICC_HaltA();
  rfid.PCD_StopCrypto1();


  // -------------------------------------------------
  // DEBOUNCE
  // -------------------------------------------------

  if (
    uid == lastUid && (now - lastScanMs) < DEBOUNCE_MS) {

    Serial.println(
      "[INFO] Scan sama dalam 3 detik - diabaikan.");

    return;
  }


  lastUid = uid;
  lastScanMs = now;


  // -------------------------------------------------
  // KIRIM DATA KE BACKEND
  // -------------------------------------------------

  if (WiFi.status() == WL_CONNECTED) {

    if (
      !sendScan(uid, getISOTimestamp(), false)) {

      Serial.println(
        "[WARN] Pengiriman gagal. Simpan antrean.");

      saveToQueue(uid);

      indicateGangguan();

    } else {

      // Kirim antrean lama jika ada
      flushQueue();
    }

  } else {

    Serial.println(
      "[WARN] WiFi putus - UID disimpan ke antrean.");

    saveToQueue(uid);

    indicateGangguan();
  }
}



// =====================================================
// 9. KONEKSI WIFI
// =====================================================

void connectWiFi() {

  Serial.print("Menghubungkan ke WiFi ");
  Serial.print(WIFI_SSID);
  Serial.print(" ... ");

  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);

  unsigned long start = millis();

  while (
    WiFi.status() != WL_CONNECTED && millis() - start < 15000) {

    delay(500);

    Serial.print(".");
  }

  Serial.println();


  if (WiFi.status() == WL_CONNECTED) {

    Serial.println("[SUCCESS] WiFi tersambung!");

    Serial.print("IP ESP32: ");
    Serial.println(WiFi.localIP());

  } else {

    Serial.println("[ERROR] WiFi gagal tersambung.");
  }
}



// =====================================================
// 10. SINKRONISASI WAKTU NTP
// =====================================================

void syncTime() {

  configTime(
    0,
    0,
    "pool.ntp.org",
    "time.nist.gov");

  Serial.print("Sinkronisasi waktu NTP ... ");

  unsigned long start = millis();

  while (
    time(nullptr) < 1700000000 && millis() - start < 10000) {

    delay(500);
  }


  if (time(nullptr) >= 1700000000) {

    timeSynced = true;

    Serial.println("berhasil.");

  } else {

    timeSynced = false;

    Serial.println("GAGAL.");
  }
}


// =====================================================
// 11. FORMAT WAKTU ISO 8601
// =====================================================

String getISOTimestamp() {

  if (!timeSynced) {
    return "";
  }

  time_t now = time(nullptr);

  struct tm tmNow;

  gmtime_r(&now, &tmNow);

  char buf[25];

  strftime(
    buf,
    sizeof(buf),
    "%Y-%m-%dT%H:%M:%SZ",
    &tmNow);

  return String(buf);
}



// =====================================================
// 12. KONVERSI UID RFID
// =====================================================

String uidToString() {

  String s = "";

  for (byte i = 0; i < rfid.uid.size; i++) {

    if (rfid.uid.uidByte[i] < 0x10) {
      s += "0";
    }

    s += String(
      rfid.uid.uidByte[i],
      HEX);
  }

  s.toUpperCase();

  return s;
}



// =====================================================
// 13. KIRIM SCAN RFID KE BACKEND
// =====================================================

bool sendScan(
  String uid,
  String scannedAt,
  bool fromQueue) {

  StaticJsonDocument<256> req;

  req["device_code"] = DEVICE_CODE;
  req["rfid_uid"] = uid;
  req["scanned_at"] = scannedAt;

  String body;

  serializeJson(req, body);


  HTTPClient http;

  http.begin(
    client,
    String(BACKEND_URL) + "/rfid/scan");

  http.addHeader(
    "Content-Type",
    "application/json");

  http.addHeader(
    "X-Device-Key",
    DEVICE_API_KEY);

  http.setTimeout(5000);


  Serial.print("POST /rfid/scan UID: ");
  Serial.print(uid);

  if (fromQueue) {
    Serial.print(" [ANTREAN]");
  }

  Serial.println();


  int code = http.POST(body);


  if (code == 200) {

    String payload = http.getString();

    http.end();

    return handleScanResult(payload);
  }


  if (code == 401) {

    Serial.println(
      "[ERROR] API KEY DITOLAK (401)");

    http.end();

    return false;
  }


  Serial.print("[ERROR] HTTP Code: ");
  Serial.println(code);

  http.end();

  return false;
}



// =====================================================
// 14. VALIDASI RESPONS BACKEND
// =====================================================

bool handleScanResult(String payload) {

  StaticJsonDocument<512> res;

  DeserializationError err =
    deserializeJson(res, payload);


  if (err) {

    Serial.print(
      "[ERROR] JSON tidak valid: ");

    Serial.println(err.c_str());

    return false;
  }


  const char* result =
    res["result"] | "unknown";


  Serial.println();
  Serial.println("======= HASIL VALIDASI =======");

  Serial.print("STATUS: ");
  Serial.println(result);


  if (res["asset"]["asset_name"]) {

    Serial.print("ASET: ");

    Serial.println(
      res["asset"]["asset_name"].as<const char*>());
  }


  if (res["reason"]) {

    Serial.print("ALASAN: ");

    Serial.println(
      res["reason"].as<const char*>());
  }


  Serial.println("==============================");


  // Ambil action dari backend
  String led = res["action"]["led"] | "";


  // -------------------------------------------------
  // STATUS DIIZINKAN
  // -------------------------------------------------

  if (led == "hijau") {

    indicateDiizinkan();

  }


  // -------------------------------------------------
  // STATUS DITOLAK
  // -------------------------------------------------

  else if (led == "merah") {

    indicateDitolak();

  }


  // -------------------------------------------------
  // UID TIDAK DIKENAL
  // -------------------------------------------------

  else if (
    led == "off" || String(result) == "tidak dikenal" || String(result) == "tak_dikenal") {

    indicateAbaikan();

  }


  // -------------------------------------------------
  // FALLBACK BERDASARKAN RESULT
  // -------------------------------------------------

  else if (String(result) == "diizinkan") {

    indicateDiizinkan();

  }

  else if (
    String(result) == "tidak dikenal" || String(result) == "tak_dikenal") {

    indicateAbaikan();

  }

  else {

    indicateDitolak();
  }


  return true;
}



// =====================================================
// 15. HEARTBEAT PERANGKAT
// =====================================================

void sendHeartbeat() {

  StaticJsonDocument<128> req;

  req["device_code"] = DEVICE_CODE;

  String body;

  serializeJson(req, body);


  HTTPClient http;

  http.begin(
    client,
    String(BACKEND_URL) + "/devices/heartbeat");

  http.addHeader(
    "Content-Type",
    "application/json");

  http.addHeader(
    "X-Device-Key",
    DEVICE_API_KEY);

  http.setTimeout(5000);


  int code = http.POST(body);


  Serial.print("Heartbeat -> HTTP ");

  Serial.println(code);


  if (code == 401) {

    Serial.println(
      "[ERROR] Heartbeat API KEY ditolak.");
  }

  http.end();
}



// =====================================================
// 16. ANTREAN OFFLINE LITTLEFS
// =====================================================

void saveToQueue(String uid) {

  if (!littleFsReady) {

    Serial.println(
      "[ERROR] LittleFS tidak aktif. UID tidak tersimpan.");

    return;
  }


  File f = LittleFS.open(
    QUEUE_FILE,
    "a");


  if (!f) {

    Serial.println(
      "[ERROR] Gagal membuka file antrean.");

    return;
  }


  f.println(
    uid + "," + getISOTimestamp());

  f.close();


  Serial.println(
    "[SUCCESS] UID disimpan ke antrean offline.");
}



// =====================================================
// 17. KIRIM ULANG ANTREAN OFFLINE
// =====================================================

void flushQueue() {

  if (!littleFsReady) {
    return;
  }

  if (!LittleFS.exists(QUEUE_FILE)) {
    return;
  }


  File f = LittleFS.open(
    QUEUE_FILE,
    "r");


  if (!f) {
    return;
  }


  String lines[20];

  int count = 0;


  while (
    f.available() && count < 20) {

    String line = f.readStringUntil('\n');

    line.trim();

    if (line.length() > 0) {

      lines[count++] = line;
    }
  }

  f.close();


  if (count == 0) {

    LittleFS.remove(QUEUE_FILE);

    return;
  }


  Serial.print(
    "Mengirim antrean offline: ");

  Serial.println(count);


  LittleFS.remove(QUEUE_FILE);


  for (int i = 0; i < count; i++) {

    int comma = lines[i].indexOf(',');


    String uid =
      (comma > 0)
        ? lines[i].substring(0, comma)
        : lines[i];


    String ts =
      (comma > 0)
        ? lines[i].substring(comma + 1)
        : "";


    if (!sendScan(uid, ts, true)) {

      saveToQueue(uid);
    }

    delay(200);
  }
}



// =====================================================
// 18. BUZZER CONTROL
// =====================================================

// Hentikan buzzer
void stopBuzzer() {

  digitalWrite(BUZZER_PIN, LOW);

  currentBuzzerPattern = BUZZER_NONE;

  buzzerStep = 0;
}


// Menjalankan tahapan pola suara
void applyBuzzerStep() {

  bool buzzerState = false;

  unsigned long duration = 0;


  switch (currentBuzzerPattern) {


      // -----------------------------------------------
      // DIIZINKAN: 2 BEEP PENDEK
      // -----------------------------------------------

    case BUZZER_ALLOWED:

      switch (buzzerStep) {

        case 0:
          buzzerState = true;
          duration = 150;
          break;

        case 1:
          buzzerState = false;
          duration = 150;
          break;

        case 2:
          buzzerState = true;
          duration = 150;
          break;

        default:
          stopBuzzer();
          return;
      }

      break;


      // -----------------------------------------------
      // DITOLAK: BUNYI PANJANG 3 DETIK
      // -----------------------------------------------

    case BUZZER_DENIED:

      if (buzzerStep == 0) {

        buzzerState = true;

        duration = 3000;

      } else {

        stopBuzzer();

        return;
      }

      break;


      // -----------------------------------------------
      // GANGGUAN: 5 BEEP PENDEK
      // -----------------------------------------------

    case BUZZER_ERROR:

      switch (buzzerStep) {

        case 0:
        case 2:
        case 4:
        case 6:
        case 8:

          buzzerState = true;

          duration = 100;

          break;


        case 1:
        case 3:
        case 5:
        case 7:

          buzzerState = false;

          duration = 100;

          break;


        default:

          stopBuzzer();

          return;
      }

      break;


    default:

      stopBuzzer();

      return;
  }


  digitalWrite(
    BUZZER_PIN,
    buzzerState ? HIGH : LOW);


  buzzerNextAction = millis() + duration;
}



// Memulai pola suara
void startBuzzerPattern(
  BuzzerPattern pattern) {

  stopBuzzer();

  currentBuzzerPattern = pattern;

  buzzerStep = 0;

  applyBuzzerStep();
}



// Update buzzer tanpa delay()
void updateBuzzer() {

  if (
    currentBuzzerPattern == BUZZER_NONE) {

    return;
  }


  unsigned long now = millis();


  if (
    (long)(now - buzzerNextAction) >= 0) {

    buzzerStep++;

    applyBuzzerStep();
  }
}



// =====================================================
// 19. INDIKATOR RFID DIIZINKAN
// =====================================================

// LED HIJAU
// BUZZER 2 KALI BEEP PENDEK

void indicateDiizinkan() {

  digitalWrite(LED_MERAH, LOW);

  digitalWrite(LED_HIJAU, HIGH);


  indicatorStart = millis();

  indicatorDuration = 2000;


  startBuzzerPattern(
    BUZZER_ALLOWED);


  Serial.println(
    "[ACCESS GRANTED] Aset diizinkan.");
}



// =====================================================
// 20. INDIKATOR RFID DITOLAK
// =====================================================

// LED MERAH
// BUZZER PANJANG 3 DETIK

void indicateDitolak() {

  digitalWrite(LED_HIJAU, LOW);

  digitalWrite(LED_MERAH, HIGH);


  indicatorStart = millis();

  indicatorDuration = 2000;


  startBuzzerPattern(
    BUZZER_DENIED);


  Serial.println(
    "[ACCESS DENIED] Aset ditolak / melanggar.");
}



// =====================================================
// 21. INDIKATOR UID TIDAK DIKENAL
// =====================================================

// SEMUA LED MATI
// BUZZER MATI

void indicateAbaikan() {

  digitalWrite(LED_HIJAU, LOW);

  digitalWrite(LED_MERAH, LOW);


  indicatorDuration = 0;


  stopBuzzer();


  Serial.println(
    "[INFO] UID tidak dikenal. Scan diabaikan.");
}



// =====================================================
// 22. INDIKATOR GANGGUAN KONEKSI
// =====================================================

// LED MERAH
// BUZZER 5 KALI BEEP PENDEK

void indicateGangguan() {

  digitalWrite(LED_HIJAU, LOW);

  digitalWrite(LED_MERAH, HIGH);


  indicatorStart = millis();

  indicatorDuration = 2000;


  startBuzzerPattern(
    BUZZER_ERROR);


  Serial.println(
    "[WARNING] Gangguan koneksi backend / WiFi.");
}



// =====================================================
// 23. UPDATE INDIKATOR LED DAN BUZZER
// =====================================================

// Dipanggil terus di dalam loop()
// Tanpa delay() sehingga RFID tetap responsif.

void updateIndicators() {

  unsigned long now = millis();


  // Matikan LED setelah 2 detik
  if (
    indicatorDuration != 0 && (now - indicatorStart >= indicatorDuration)) {

    digitalWrite(LED_HIJAU, LOW);

    digitalWrite(LED_MERAH, LOW);

    indicatorDuration = 0;
  }


  // Jalankan pola buzzer
  updateBuzzer();
}


// =====================================================
//              END OF SMARTTRACK PROGRAM
// =====================================================