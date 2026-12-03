const { pool } = require('../config/database');

async function getAllAssetLogs(filters = {}) {
    const clauses = [];
    const values = [];
    if (filters.result) {
        clauses.push('l.result = ?');
        values.push(filters.result);
    }
    if (filters.from) {
        clauses.push('l.scanned_at >= ?');
        values.push(filters.from);
    }
    if (filters.to) {
        clauses.push('l.scanned_at <= ?');
        values.push(filters.to);
    }
    if (filters.search) {
        clauses.push('(l.rfid_uid LIKE ? OR a.asset_code LIKE ? OR a.asset_name LIKE ?)');
        const term = `%${filters.search}%`;
        values.push(term, term, term);
    }
    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const limit = filters.limit ? `LIMIT ${Math.max(1, Math.min(parseInt(filters.limit, 10) || 50, 500))}` : '';
    const [rows] = await pool.execute(
        `SELECT l.*,
                JSON_OBJECT(
                    'id', a.id, 'asset_code', a.asset_code,
                    'asset_name', a.asset_name, 'category', a.category,
                    'rfid_uid', a.rfid_uid, 'status', a.status
                ) AS asset,
                JSON_OBJECT(
                    'id', d.id, 'device_code', d.device_code,
                    'location', d.location, 'device_status', d.device_status,
                    'last_seen', d.last_seen
                ) AS device
         FROM asset_logs l
         LEFT JOIN assets a ON a.id = l.asset_id
         LEFT JOIN devices d ON d.id = l.device_id
         ${where}
         ORDER BY l.scanned_at DESC ${limit}`,
        values
    );
    return rows.map((row) => ({
        ...row,
        asset: row.asset_id ? normalizeJson(row.asset) : null,
        device: row.device_id ? normalizeJson(row.device) : null
    }));
}

function normalizeJson(value) {
    if (!value) return null;
    if (typeof value === 'object') return value;
    try { return JSON.parse(value); } catch { return null; }
}

async function getAssetLogById(id) {
    const rows = await getAllAssetLogs();
    return rows.find((row) => String(row.id) === String(id)) || null;
}

async function createAssetLog({
    rfid_uid,
    asset_id = null,
    device_id = null,
    event_type = 'scan',
    result,
    reason = null,
    scanned_at = null,
    handled = false
}) {
    const [resultSet] = await pool.execute(
        `INSERT INTO asset_logs
         (rfid_uid, asset_id, device_id, event_type, result, reason, scanned_at, handled)
         VALUES (?, ?, ?, ?, ?, ?, COALESCE(?, NOW()), ?)`,
        [rfid_uid, asset_id, device_id, event_type, result, reason, scanned_at, handled]
    );
    return getAssetLogById(resultSet.insertId);
}

async function markHandled(id) {
    await pool.execute('UPDATE asset_logs SET handled = 1 WHERE id = ?', [id]);
    return getAssetLogById(id);
}

module.exports = {
    getAllAssetLogs,
    getAssetLogById,
    createAssetLog,
    markHandled
};