
#include <SPI.h>
#include <MFRC522.h>

// ================================
// KONFIGURASI PIN ESP32
// ================================

#define RFID_SS_PIN   5
#define RFID_RST_PIN  22

#define RFID_SCK_PIN  18
#define RFID_MISO_PIN 19
#define RFID_MOSI_PIN 23

// Inisialisasi RFID
MFRC522 rfid(RFID_SS_PIN, RFID_RST_PIN);

// ================================
// SETUP
// ================================

void setup() {
  Serial.begin(115200);
  delay(1000);

  Serial.println();
  Serial.println("================================");
  Serial.println("     ESP32 RFID MFRC522 TEST");
  Serial.println("================================");

  // Inisialisasi SPI ESP32
  SPI.begin(
    RFID_SCK_PIN,
    RFID_MISO_PIN,
    RFID_MOSI_PIN,
    RFID_SS_PIN
  );

  // Inisialisasi modul RFID
  rfid.PCD_Init();

  delay(100);

  // Informasi modul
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

  Serial.println("--------------------------------");
  Serial.println("Tempelkan kartu RFID...");
  Serial.println("--------------------------------");
}

// ================================
// LOOP
// ================================

void loop() {

  // Cek apakah kartu tersedia
  if (!rfid.PICC_IsNewCardPresent()) {
    return;
  }

  // Membaca UID kartu
  if (!rfid.PICC_ReadCardSerial()) {
    return;
  }

  Serial.println();
  Serial.println("================================");
  Serial.println("       RFID CARD DETECTED");
  Serial.println("================================");

  // Tampilkan UID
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

  // Hentikan komunikasi dengan kartu
  rfid.PICC_HaltA();
  rfid.PCD_StopCrypto1();

  delay(500);
}
