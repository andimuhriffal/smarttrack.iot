const config = require('../config/config');

async function postJson(pathname, body) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(config.apiBaseUrl + pathname, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Device-Key': config.deviceApiKey,
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    const data = await res.json().catch(() => ({}));
    return { status: res.status, data };
  } finally {
    clearTimeout(timeout);
  }
}

// Kirim event RFID ke backend. Sukses hanya jika backend membalas
// 2xx dengan success=true (termasuk duplicate: event sudah tersimpan).
function postEvent(event) {
  return postJson('/devices/events', {
    device_code: config.deviceCode,
    event_id: event.event_id,
    uid: event.uid,
    scanned_at: event.scanned_at,
  });
}

function postHeartbeat(pendingEvents) {
  return postJson('/devices/heartbeat', {
    device_code: config.deviceCode,
    pending_events: pendingEvents,
  });
}

module.exports = { postEvent, postHeartbeat };
