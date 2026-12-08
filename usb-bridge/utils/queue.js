const fs = require('fs');
const path = require('path');
const config = require('../config/config');
const logger = require('./logger');

// Antrean event persisten: event yang belum terkonfirmasi backend
// disimpan ke data/queue.json supaya tidak hilang saat Bridge atau
// backend mati. Dedupe berdasarkan event_id.
class EventQueue {
  constructor() {
    this.items = [];
    this.load();
  }

  load() {
    try {
      const raw = fs.readFileSync(config.queueFile, 'utf8');
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) this.items = parsed;
    } catch {
      this.items = [];
    }
    if (this.items.length) {
      logger.info(`Antrean dimuat: ${this.items.length} event menunggu sinkronisasi`);
    }
  }

  persist() {
    fs.mkdirSync(path.dirname(config.queueFile), { recursive: true });
    const tmp = config.queueFile + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(this.items, null, 2));
    fs.renameSync(tmp, config.queueFile);
  }

  add(event) {
    if (this.items.some((e) => e.event_id === event.event_id)) return false;
    this.items.push(event);
    this.persist();
    return true;
  }

  remove(eventId) {
    this.items = this.items.filter((e) => e.event_id !== eventId);
    this.persist();
  }

  peek() {
    return this.items[0] || null;
  }

  get size() {
    return this.items.length;
  }
}

module.exports = EventQueue;
