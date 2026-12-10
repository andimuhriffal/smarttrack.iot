const crypto = require('crypto');
const { pool } = require('../config/database');

// Alat dianggap online hanya jika heartbeat terakhir masih segar.
// Firmware kirim heartbeat tiap 10 detik, jadi ambang 30 detik
// (= 10 dtk + toleransi 20 dtk keterlambatan jaringan).
const ONLINE_TIMEOUT_SECONDS = 30;

// Tandai perangkat yang sudah lama tidak kirim heartbeat menjadi 'offline'.
// Dipanggil sebelum membaca daftar/perangkat agar status yang dibaca web
// selalu segar (lazy cleanup — tanpa perlu job latar belakang).
async function markStaleDevicesOffline() {
    const [result] = await pool.execute(
        `UPDATE devices
         SET device_status = 'offline'
         WHERE device_status = 'online'
           AND (last_seen IS NULL OR last_seen < NOW() - INTERVAL 30 SECOND)`
    );
    return result.affectedRows;
}

async function getAllDevices() {
    await markStaleDevicesOffline();
    const [rows] = await pool.execute(
        `SELECT d.id, d.device_code, d.location, d.device_status, d.last_seen,
                d.sync_pending,
                (SELECT COUNT(*) FROM asset_logs l WHERE l.device_id = d.id) AS event_count
         FROM devices d ORDER BY d.id DESC`
    );
    return rows;
}

async function getDeviceById(id) {
    await markStaleDevicesOffline();
    const [rows] = await pool.execute(
        `SELECT d.id, d.device_code, d.location, d.device_status, d.last_seen,
                d.sync_pending,
                (SELECT COUNT(*) FROM asset_logs l WHERE l.device_id = d.id) AS event_count
         FROM devices d WHERE d.id = ? LIMIT 1`,
        [id]
    );
    return rows[0] || null;
}

async function getDeviceByCode(device_code) {
    const [rows] = await pool.execute(
        `SELECT id, device_code, location, device_status, last_seen, api_key_hash
         FROM devices WHERE device_code = ? LIMIT 1`,
        [device_code]
    );
    return rows[0] || null;
}

async function createDevice({ device_code, location }) {
    const apiKey = crypto.randomBytes(24).toString('hex');
    const api_key_hash = crypto.createHash('sha256').update(apiKey).digest('hex');
    const [result] = await pool.execute(
        `INSERT INTO devices
         (device_code, location, device_status, last_seen, api_key_hash)
         VALUES (?, ?, 'offline', NULL, ?)`,
        [device_code, location, api_key_hash]
    );
    return { device: await getDeviceById(result.insertId), apiKey };
}

async function updateDevice(id, { device_code, location, device_status = null, last_seen = null }) {
    await pool.execute(
        `UPDATE devices
         SET device_code = ?, location = ?,
             device_status = COALESCE(?, device_status),
             last_seen = COALESCE(?, last_seen)
         WHERE id = ?`,
        [device_code, location, device_status, last_seen, id]
    );
    return getDeviceById(id);
}

async function deleteDevice(id) {
    const [result] = await pool.execute('DELETE FROM devices WHERE id = ?', [id]);
    return result.affectedRows > 0;
}

async function heartbeat(device_code, syncPending = null) {
    const [result] = await pool.execute(
        `UPDATE devices
         SET device_status = 'online', last_seen = NOW(),
             sync_pending = COALESCE(?, sync_pending)
         WHERE device_code = ?`,
        [syncPending, device_code]
    );
    return result.affectedRows > 0;
}

module.exports = {
    getAllDevices,
    getDeviceById,
    getDeviceByCode,
    createDevice,
    updateDevice,
    deleteDevice,
    heartbeat,
    markStaleDevicesOffline,
    ONLINE_TIMEOUT_SECONDS
};