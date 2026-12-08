const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const config = {
  serialPort: (process.env.SERIAL_PORT || '').trim(),
  baudRate: Number(process.env.SERIAL_BAUD_RATE || 115200),
  apiBaseUrl: (process.env.API_BASE_URL || 'http://127.0.0.1:5000/api').replace(/\/$/, ''),
  deviceId: (process.env.DEVICE_ID || 'ESP32-001').trim(),
  deviceCode: (process.env.DEVICE_CODE || 'DEV-GATE-01').trim(),
  deviceApiKey: (process.env.DEVICE_API_KEY || '').trim(),
  queueFile: path.join(__dirname, '..', 'data', 'queue.json'),
  logFile: path.join(__dirname, '..', 'logs', 'bridge.log'),
};

if (!config.deviceApiKey || config.deviceApiKey === 'CHANGE_ME') {
  console.error('[bridge] DEVICE_API_KEY belum diisi di usb-bridge/.env');
  process.exit(1);
}

module.exports = config;
