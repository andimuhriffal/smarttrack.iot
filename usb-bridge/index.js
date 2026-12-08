// SmartTrack USB Bridge
// ESP32 + MFRC522 --USB Serial (JSON Lines)--> Bridge --HTTP--> Express API
//
// - Event RFID disimpan ke antrean persisten sebelum diteruskan.
// - ACK SAVED hanya dikirim ke ESP32 setelah backend memastikan
//   event tersimpan (termasuk jika backend menyatakan duplikat).
// - Backend mati: event tetap di antrean, retry exponential backoff.
// - USB putus: ESP32 menyimpan event di LittleFS dan mengirim ulang
//   setelah tersambung; dedupe event_id mencegah log ganda.
const config = require('./config/config');
const logger = require('./utils/logger');
const EventQueue = require('./utils/queue');
const SerialLink = require('./services/serial');
const api = require('./services/api');

const queue = new EventQueue();
let processing = false;
let retryDelayMs = 1000;
const MAX_RETRY_DELAY_MS = 30000;

const UID_PATTERN = /^[0-9A-Fa-f]{4,32}$/;

function validateScan(msg) {
  if (msg.device_id !== config.deviceId) {
    return `device_id tidak dikenal: ${msg.device_id}`;
  }
  if (!msg.event_id || String(msg.event_id).length > 64) {
    return 'event_id tidak valid';
  }
  if (!msg.uid || !UID_PATTERN.test(String(msg.uid).replace(/[:\s]/g, ''))) {
    return `uid tidak valid: ${msg.uid}`;
  }
  return null;
}

function sendAck(eventId, result, action) {
  const sent = serial.send({
    type: 'ACK',
    event_id: eventId,
    status: 'SAVED',
    result: result || null,
    action: action || { led: 'off', buzzer: 'off' },
  });
  if (sent) logger.info(`ACK terkirim: ${eventId} (${result || '-'})`);
  else logger.warn(`ACK ${eventId} tidak terkirim (USB putus), ESP32 akan kirim ulang`);
}

// Proses antrean satu per satu (urutan pemindaian terjaga).
async function processQueue() {
  if (processing) return;
  processing = true;
  try {
    let event = queue.peek();
    while (event) {
      try {
        const { status, data } = await api.postEvent(event);
        if (status >= 200 && status < 300 && data.success) {
          queue.remove(event.event_id);
          retryDelayMs = 1000;
          logger.info(
            `Event ${event.event_id} tersimpan: uid=${event.uid} hasil=${data.result}` +
              (data.duplicate ? ' (duplikat, sudah ada)' : '')
          );
          sendAck(event.event_id, data.result, data.action);
          reportHeartbeat();
        } else if (status === 400 || status === 401) {
          // Ditolak permanen (validasi/token): jangan retry selamanya.
          logger.error(
            `Event ${event.event_id} ditolak backend (${status}): ${data.message || ''}`
          );
          queue.remove(event.event_id);
        } else {
          throw new Error(`backend membalas ${status}`);
        }
      } catch (err) {
        logger.warn(
          `Backend tidak terjangkau (${err.message}). ` +
            `${queue.size} event menunggu, retry ${retryDelayMs / 1000} dtk`
        );
        await new Promise((r) => setTimeout(r, retryDelayMs));
        retryDelayMs = Math.min(retryDelayMs * 2, MAX_RETRY_DELAY_MS);
      }
      event = queue.peek();
    }
  } finally {
    processing = false;
  }
}

async function reportHeartbeat() {
  try {
    await api.postHeartbeat(queue.size);
  } catch {
    // Backend mati: heartbeat berikutnya akan melaporkan lagi.
  }
}

function handleLine(line) {
  let msg;
  try {
    msg = JSON.parse(line);
  } catch {
    logger.warn(`Baris bukan JSON, diabaikan: ${line.slice(0, 120)}`);
    return;
  }

  if (msg.type === 'HEARTBEAT') {
    if (msg.device_id !== config.deviceId) {
      logger.warn(`Heartbeat device_id tidak dikenal: ${msg.device_id}`);
      return;
    }
    reportHeartbeat();
    return;
  }

  if (msg.type === 'RFID_SCAN') {
    const error = validateScan(msg);
    if (error) {
      logger.warn(`Event ditolak: ${error}`);
      return;
    }
    // ESP32 tidak punya jam dinding (tanpa Wi-Fi/NTP): ia mengirim
    // age_ms (umur event saat dikirim), Bridge menghitung waktu
    // pemindaian dari jam komputer server.
    const ageMs = Number(msg.age_ms) > 0 ? Number(msg.age_ms) : 0;
    const event = {
      event_id: String(msg.event_id),
      uid: String(msg.uid).replace(/[:\s]/g, '').toUpperCase(),
      scanned_at: new Date(Date.now() - ageMs).toISOString(),
      received_at: new Date().toISOString(),
    };
    if (queue.add(event)) {
      logger.info(`Event diterima: ${event.event_id} uid=${event.uid}`);
    } else {
      logger.info(`Event ${event.event_id} sudah ada di antrean (kirim ulang ESP32)`);
    }
    processQueue();
    return;
  }

  logger.warn(`Tipe pesan tidak dikenal: ${msg.type}`);
}

const serial = new SerialLink(handleLine);

logger.info('SmartTrack USB Bridge mulai');
logger.info(`Backend: ${config.apiBaseUrl} | Device: ${config.deviceCode} (${config.deviceId})`);
serial.start();
processQueue(); // lanjutkan antrean lama jika ada
