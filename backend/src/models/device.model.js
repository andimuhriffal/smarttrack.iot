const crypto = require('crypto');
const { pool } = require('../config/database');

async function getAllDevices() {
    const [rows] = await pool.execute(
        `SELECT id, device_code, location, device_status, last_seen
         FROM devices ORDER BY id DESC`
    );
    return rows;
}

async function getDeviceById(id) {
    const [rows] = await pool.execute(
        `SELECT id, device_code, location, device_status, last_seen
         FROM devices WHERE id = ? LIMIT 1`,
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

async function heartbeat(device_code) {
    const [result] = await pool.execute(
        `UPDATE devices
         SET device_status = 'online', last_seen = NOW()
         WHERE device_code = ?`,
        [device_code]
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
    heartbeat
};