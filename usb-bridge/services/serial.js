const { SerialPort } = require('serialport');
const { ReadlineParser } = require('@serialport/parser-readline');
const config = require('../config/config');
const logger = require('../utils/logger');

// Vendor ID chip USB-serial yang umum di board ESP32:
// 10c4 = Silicon Labs CP210x, 1a86 = QinHeng CH340,
// 303a = Espressif (native USB).
const KNOWN_VENDOR_IDS = ['10c4', '1a86', '303a'];

async function detectPort() {
  if (config.serialPort) return config.serialPort;
  const ports = await SerialPort.list();
  const match = ports.find(
    (p) => p.vendorId && KNOWN_VENDOR_IDS.includes(p.vendorId.toLowerCase())
  );
  if (match) {
    logger.info(
      `ESP32 terdeteksi di ${match.path} (${match.manufacturer || 'USB Serial'})`
    );
    return match.path;
  }
  return null;
}

// Mengelola koneksi serial: buka port, baca baris JSON, reconnect
// otomatis saat USB dicabut/dipasang lagi (nomor COM bisa berubah).
class SerialLink {
  constructor(onLine) {
    this.onLine = onLine;
    this.port = null;
    this.connected = false;
    this.reconnectTimer = null;
  }

  async start() {
    await this.connect();
  }

  async connect() {
    let portPath = null;
    try {
      portPath = await detectPort();
    } catch (err) {
      logger.warn(`Gagal memindai port serial: ${err.message}`);
    }
    if (!portPath) {
      logger.warn('ESP32 tidak terdeteksi. Menunggu USB tersambung...');
      return this.scheduleReconnect();
    }

    const port = new SerialPort({
      path: portPath,
      baudRate: config.baudRate,
      autoOpen: false,
    });
    this.port = port;

    port.open((err) => {
      if (err) {
        logger.warn(`Gagal membuka ${portPath}: ${err.message}`);
        return this.scheduleReconnect();
      }
      this.connected = true;
      logger.info(`Serial tersambung: ${portPath} @ ${config.baudRate} baud`);
    });

    const parser = port.pipe(new ReadlineParser({ delimiter: '\n' }));
    parser.on('data', (line) => {
      const trimmed = line.trim();
      if (trimmed) this.onLine(trimmed);
    });

    port.on('close', () => {
      if (this.connected) logger.warn('Koneksi USB terputus');
      this.connected = false;
      this.port = null;
      this.scheduleReconnect();
    });
    port.on('error', (err) => {
      logger.warn(`Serial error: ${err.message}`);
    });
  }

  scheduleReconnect() {
    if (this.reconnectTimer) return;
    this.reconnectTimer = setTimeout(async () => {
      this.reconnectTimer = null;
      if (!this.connected) await this.connect();
    }, 3000);
  }

  // Kirim satu baris JSON ke ESP32 (ACK). Mengembalikan false jika
  // port sedang tidak tersambung; ESP32 akan mengirim ulang event
  // yang belum menerima ACK.
  send(obj) {
    if (!this.port || !this.connected) return false;
    this.port.write(JSON.stringify(obj) + '\n', (err) => {
      if (err) logger.warn(`Gagal menulis ke serial: ${err.message}`);
    });
    return true;
  }
}

module.exports = SerialLink;
