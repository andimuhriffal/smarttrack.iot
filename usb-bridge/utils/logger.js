const fs = require('fs');
const path = require('path');
const config = require('../config/config');

fs.mkdirSync(path.dirname(config.logFile), { recursive: true });

function write(level, message) {
  const line = `[${new Date().toISOString()}] [${level}] ${message}`;
  console.log(line);
  try {
    fs.appendFileSync(config.logFile, line + '\n');
  } catch {
    // Log file gagal ditulis tidak boleh menghentikan bridge.
  }
}

module.exports = {
  info: (m) => write('INFO', m),
  warn: (m) => write('WARN', m),
  error: (m) => write('ERROR', m),
};
