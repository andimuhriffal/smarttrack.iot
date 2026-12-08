/*
 * ============================================================================
 * SmartTrack — Firmware RFID Gate via USB Serial (tanpa Wi-Fi)
 * ESP32 WROOM 32D + MFRC522 + LED Hijau/Merah + Buzzer
 * ============================================================================
 * ALUR:
 *  - Kartu/tag ditempel ke MFRC522 -> UID dibaca
 *  - Event dikirim sebagai JSON satu baris (JSON Lines) lewat USB Serial
 *    115200 ke Node.js USB Bridge di komputer server
 *  - Bridge meneruskan ke backend (HTTP) dan membalas ACK hanya setelah
 *    event tersimpan di MySQL
 *  - ACK membawa action LED/buzzer dari backend:
 *      diizinkan     -> LED hijau 2 detik
 *      ditolak       -> LED merah 2 detik + buzzer
 *      tidak dikenal -> diabaikan (tanpa LED/buzzer, tanpa dicatat)
 *  - Event TIDAK dihapus sebelum ACK diterima. Event disimpan di
 *    LittleFS, jadi USB putus / Bridge mati / ESP32 restart tidak
 *    menghilangkan pemindaian; event dikirim ulang otomatis.
 *  - Heartbeat tiap 10 detik agar status perangkat di dashboard akurat.
 *  - ESP32 tidak memakai Wi-Fi sama sekali pada jalur ini.
 *
 * WIRING (sama seperti firmware Wi-Fi):
 *  MFRC522 3.3V -> 3V3 | GND -> GND | SDA(SS) -> GPIO5 | SCK -> GPIO18
 *  MOSI -> GPIO23 | MISO -> GPIO19 | RST -> GPIO22 | IRQ tidak dipakai
 *  LED Hijau -> GPIO25 | LED Merah -> GPIO26 | Buzzer -> GPIO27
 *  MFRC522 HANYA 3,3 V — jangan hubungkan ke 5 V / VIN.
 *
 * LIBRARY (Arduino IDE > Tools > Manage Libraries):
 *  1. "MFRC522" oleh GithubCommunity
 *  2. "ArduinoJson" oleh Benoit Blanchon — versi 6.x
 *
 * CARA PAKAI:
 *  1. Board: "ESP32 Dev Module", Partition Scheme:
 *     "Default 4MB with spiffs" (LittleFS untuk antrean event).
 *  2. Upload. Setelah itu JANGAN buka Serial Monitor bersamaan dengan
 *     USB Bridge — satu COM port hanya bisa dipakai satu program.
 *  3. Jalankan USB Bridge di komputer server (folder usb-bridge).
 * ============================================================================
 */

#include <LittleFS.h>
#include <SPI.h>
#include <MFRC522.h>
#include <ArduinoJson.h>

// ======== IDENTITAS PERANGKAT ========
const char* DEVICE_ID = "ESP32-001";  // harus sama dengan DEVICE_ID di usb-bridge/.env

// ======== PIN ========
#define RFID_SS_PIN   5
#define RFID_RST_PIN  22
#define LED_HIJAU     25
#define LED_MERAH     26
#define BUZZER_PIN    27

MFRC522 rfid(RFID_SS_PIN, RFID_RST_PIN);

// ======== KONSTANTA ========
const unsigned long DEBOUNCE_MS    = 3000;   // UID sama dalam 3 detik diabaikan
const unsigned long HEARTBEAT_MS   = 10000;  // heartbeat tiap 10 detik
const unsigned long ACK_TIMEOUT_MS = 5000;   // kirim ulang bila ACK tak datang
const char* QUEUE_FILE = "/queue.jsonl";     // antrean event di LittleFS
const int MAX_QUEUE = 200;                   // batas antrean (fail-closed di atas ini)

// ======== STATE ========
struct QueuedEvent {
  String eventId;
  String uid;
  unsigned long createdMs;  // millis() saat terbaca (0 = dari boot sebelumnya)
};
QueuedEvent queue[MAX_QUEUE];
int queueCount = 0;
bool awaitingAck = false;
unsigned long lastSendMs = 0;
unsigned long lastHeartbeatMs = 0;
unsigned long eventCounter = 0;
String lastUid = "";
unsigned long lastScanMs = 0;
String serialBuffer = "";

// Indikator non-blocking
unsigned long indicatorOffMs = 0;
bool buzzerOn = false;

// ------------------------------------------------------------------
// Antrean persisten (LittleFS, satu JSON per baris)
// ------------------------------------------------------------------
void saveQueue() {
  File f = LittleFS.open(QUEUE_FILE, "w");
  if (!f) return;
  for (int i = 0; i < queueCount; i++) {
    StaticJsonDocument<192> doc;
    doc["event_id"] = queue[i].eventId;
    doc["uid"] = queue[i].uid;
    String line;
    serializeJson(doc, line);
    f.println(line);
  }
  f.close();
}

void loadQueue() {
  queueCount = 0;
  File f = LittleFS.open(QUEUE_FILE, "r");
  if (!f) return;
  while (f.available() && queueCount < MAX_QUEUE) {
    String line = f.readStringUntil('\n');
    line.trim();
    if (!line.length()) continue;
    StaticJsonDocument<192> doc;
    if (deserializeJson(doc, line)) continue;
    queue[queueCount].eventId = String((const char*)doc["event_id"]);
    queue[queueCount].uid = String((const char*)doc["uid"]);
    queue[queueCount].createdMs = 0;  // umur tak diketahui setelah restart
    queueCount++;
  }
  f.close();
}

bool enqueueEvent(const String& uid) {
  if (queueCount >= MAX_QUEUE) return false;
  // event_id unik lintas restart: acak boot + counter + millis
  String eventId = "EVT-" + String(DEVICE_ID) + "-" +
                   String((uint32_t)esp_random(), HEX) + "-" +
                   String(++eventCounter);
  queue[queueCount].eventId = eventId;
  queue[queueCount].uid = uid;
  queue[queueCount].createdMs = millis();
  queueCount++;
  saveQueue();
  return true;
}

void removeEvent(const String& eventId) {
  for (int i = 0; i < queueCount; i++) {
    if (queue[i].eventId == eventId) {
      for (int j = i; j < queueCount - 1; j++) queue[j] = queue[j + 1];
      queueCount--;
      saveQueue();
      return;
    }
  }
}

// ------------------------------------------------------------------
// Indikator LED/buzzer (non-blocking)
// ------------------------------------------------------------------
void setIndicator(bool hijau, bool merah, bool buzzer, unsigned long durasiMs) {
  digitalWrite(LED_HIJAU, hijau ? HIGH : LOW);
  digitalWrite(LED_MERAH, merah ? HIGH : LOW);
  digitalWrite(BUZZER_PIN, buzzer ? HIGH : LOW);
  buzzerOn = buzzer;
  indicatorOffMs = millis() + durasiMs;
}
void indicateDiizinkan() { setIndicator(true, false, false, 2000); }
void indicateDitolak()   { setIndicator(false, true, true, 2000); }
void indicateAbaikan()   { setIndicator(false, false, false, 0); }
void indicateGangguan()  { setIndicator(false, true, true, 300); }

void updateIndicator() {
  if (indicatorOffMs && millis() >= indicatorOffMs) {
    digitalWrite(LED_HIJAU, LOW);
    digitalWrite(LED_MERAH, LOW);
    digitalWrite(BUZZER_PIN, LOW);
    buzzerOn = false;
    indicatorOffMs = 0;
  }
}

// ------------------------------------------------------------------
// Komunikasi USB Serial (JSON Lines)
// ------------------------------------------------------------------
void sendHeadEvent() {
  if (!queueCount) return;
  QueuedEvent& ev = queue[0];
  StaticJsonDocument<256> doc;
  doc["type"] = "RFID_SCAN";
  doc["device_id"] = DEVICE_ID;
  doc["event_id"] = ev.eventId;
  doc["uid"] = ev.uid;
  // ESP32 tanpa Wi-Fi tidak punya jam dinding; kirim umur event,
  // Bridge menghitung waktu pemindaian dari jam komputer server.
  doc["age_ms"] = ev.createdMs ? (millis() - ev.createdMs) : 0;
  String line;
  serializeJson(doc, line);
  Serial.println(line);
  awaitingAck = true;
  lastSendMs = millis();
}

void sendHeartbeat() {
  StaticJsonDocument<128> doc;
  doc["type"] = "HEARTBEAT";
  doc["device_id"] = DEVICE_ID;
  doc["pending"] = queueCount;
  String line;
  serializeJson(doc, line);
  Serial.println(line);
  lastHeartbeatMs = millis();
}

void handleAck(StaticJsonDocument<384>& doc) {
  String eventId = String((const char*)doc["event_id"]);
  String status = String((const char*)doc["status"]);
  if (status != "SAVED") return;
  // Hanya event terdepan yang sedang menunggu ACK; ACK lain diabaikan
  // (event-nya tetap di antrean dan akan dikirim ulang).
  if (!queueCount || queue[0].eventId != eventId) return;

  String led = String((const char*)doc["action"]["led"]);
  String buzzer = String((const char*)doc["action"]["buzzer"]);
  removeEvent(eventId);
  awaitingAck = false;

  if (led == "hijau") indicateDiizinkan();
  else if (led == "merah") indicateDitolak();
  else indicateAbaikan();
  (void)buzzer;  // buzzer mengikuti pola LED merah seperti firmware Wi-Fi
}

void pollSerial() {
  while (Serial.available()) {
    char c = (char)Serial.read();
    if (c == '\n') {
      serialBuffer.trim();
      if (serialBuffer.length()) {
        StaticJsonDocument<384> doc;
        if (!deserializeJson(doc, serialBuffer)) {
          if (String((const char*)doc["type"]) == "ACK") handleAck(doc);
        }
      }
      serialBuffer = "";
    } else if (c != '\r') {
      serialBuffer += c;
      if (serialBuffer.length() > 512) serialBuffer = "";  // buang baris rusak
    }
  }
}

// ------------------------------------------------------------------
// Baca kartu
// ------------------------------------------------------------------
void pollCard() {
  if (!rfid.PICC_IsNewCardPresent()) return;
  if (!rfid.PICC_ReadCardSerial()) return;

  String uid = "";
  for (byte i = 0; i < rfid.uid.size; i++) {
    if (rfid.uid.uidByte[i] < 0x10) uid += "0";
    uid += String(rfid.uid.uidByte[i], HEX);
  }
  uid.toUpperCase();
  rfid.PICC_HaltA();
  rfid.PCD_StopCrypto1();

  unsigned long now = millis();
  if (uid == lastUid && (now - lastScanMs) < DEBOUNCE_MS) return;
  lastUid = uid;
  lastScanMs = now;

  if (!enqueueEvent(uid)) {
    // Antrean penuh: fail-closed, beri tanda gangguan.
    indicateGangguan();
  }
}

// ------------------------------------------------------------------
void setup() {
  Serial.begin(115200);
  pinMode(LED_HIJAU, OUTPUT);
  pinMode(LED_MERAH, OUTPUT);
  pinMode(BUZZER_PIN, OUTPUT);
  digitalWrite(LED_HIJAU, LOW);
  digitalWrite(LED_MERAH, LOW);
  digitalWrite(BUZZER_PIN, LOW);

  SPI.begin();
  rfid.PCD_Init();
  rfid.PCD_SetAntennaGain(rfid.RxGain_38dB);

  if (!LittleFS.begin(true)) {
    // Tanpa LittleFS antrean hanya di RAM; tetap jalan.
  }
  loadQueue();
  sendHeartbeat();
}

void loop() {
  pollCard();
  pollSerial();
  updateIndicator();

  unsigned long now = millis();
  if (queueCount && (!awaitingAck || (now - lastSendMs) >= ACK_TIMEOUT_MS)) {
    sendHeadEvent();
  }
  if ((now - lastHeartbeatMs) >= HEARTBEAT_MS) {
    sendHeartbeat();
  }
}
