const { pool } = require('../config/database');
const { normalizeRfidUid } = require('../utils/rfid');

async function getAllAssets(search = '') {
    const term = String(search || '').trim();
    if (term) {
        const [rows] = await pool.execute(
            `
            SELECT
                id, asset_code, asset_name, category, room, description,
                rfid_uid, \`condition\`, status, created_at, updated_at
            FROM assets
            WHERE asset_code LIKE ? OR asset_name LIKE ? OR category LIKE ? OR room LIKE ? OR rfid_uid LIKE ?
            ORDER BY id DESC
            `,
            [`%${term}%`, `%${term}%`, `%${term}%`, `%${term}%`, `%${term}%`]
        );
        return rows;
    }

    const [rows] = await pool.execute(
        `
        SELECT
            id,
            asset_code,
            asset_name,
            category,
            room,
            description,
            rfid_uid,
            \`condition\`,
            status,
            created_at,
            updated_at
        FROM assets
        ORDER BY id DESC
        `
    );

    return rows;
}

async function getAssetById(id) {
    const [rows] = await pool.execute(
        `
        SELECT
            id,
            asset_code,
            asset_name,
            category,
            room,
            description,
            rfid_uid,
            \`condition\`,
            status,
            created_at,
            updated_at
        FROM assets
        WHERE id = ?
        LIMIT 1
        `,
        [id]
    );

    return rows[0] || null;
}

async function createAsset({
    asset_code,
    asset_name,
    category = null,
    room = null,
    description = null,
    rfid_uid = null,
    condition = null,
    status = 'tersedia'
}) {
    const [result] = await pool.execute(
        `
        INSERT INTO assets
            (asset_code, asset_name, category, room, room_id, description, rfid_uid, \`condition\`, status)
        VALUES
            (?, ?, ?, ?, (SELECT id FROM rooms WHERE room_name = ? LIMIT 1), ?, ?, ?, ?)
        `,
        [asset_code, asset_name, category, room, room, description, normalizeRfidUid(rfid_uid), condition, status]
    );

    return getAssetById(result.insertId);
}

async function updateAsset(id, {
    asset_code,
    asset_name,
    category = null,
    room = null,
    description = null,
    rfid_uid = null,
    condition = null,
    status = 'tersedia'
}) {
    await pool.execute(
        `
        UPDATE assets
        SET
            asset_code = ?,
            asset_name = ?,
            category = ?,
            room = ?,
            room_id = (SELECT id FROM rooms WHERE room_name = ? LIMIT 1),
            description = ?,
            rfid_uid = ?,
            \`condition\` = ?,
            status = ?
        WHERE id = ?
        `,
        [asset_code, asset_name, category, room, room, description, normalizeRfidUid(rfid_uid), condition, status, id]
    );

    return getAssetById(id);
}

async function deleteAsset(id) {
    const [result] = await pool.execute(
        'DELETE FROM assets WHERE id = ?',
        [id]
    );

    return result.affectedRows > 0;
}

async function linkRfid(id, rfid_uid) {
    rfid_uid = normalizeRfidUid(rfid_uid);
    const [existing] = await pool.execute(
        'SELECT id, asset_code FROM assets WHERE rfid_uid = ? AND id != ? LIMIT 1',
        [rfid_uid, id]
    );

    if (existing.length) {
        const error = new Error(`UID sudah tertaut ke aset ${existing[0].asset_code}`);
        error.code = 'RFID_DUPLICATE';
        throw error;
    }

    await pool.execute(
        'UPDATE assets SET rfid_uid = ? WHERE id = ?',
        [rfid_uid || null, id]
    );

    return getAssetById(id);
}

module.exports = {
    getAllAssets,
    getAssetById,
    createAsset,
    updateAsset,
    deleteAsset,
    linkRfid
};