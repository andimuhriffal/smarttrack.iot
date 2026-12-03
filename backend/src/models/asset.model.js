const { pool } = require('../config/database');

async function getAllAssets() {
    const [rows] = await pool.execute(
        `
        SELECT
            id,
            asset_code,
            asset_name,
            category,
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
    description = null,
    rfid_uid = null,
    condition = null,
    status = 'tersedia'
}) {
    const [result] = await pool.execute(
        `
        INSERT INTO assets
            (asset_code, asset_name, category, description, rfid_uid, \`condition\`, status)
        VALUES
            (?, ?, ?, ?, ?, ?, ?)
        `,
        [asset_code, asset_name, category, description, rfid_uid, condition, status]
    );

    return getAssetById(result.insertId);
}

async function updateAsset(id, {
    asset_code,
    asset_name,
    category = null,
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
            description = ?,
            rfid_uid = ?,
            \`condition\` = ?,
            status = ?
        WHERE id = ?
        `,
        [asset_code, asset_name, category, description, rfid_uid, condition, status, id]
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

module.exports = {
    getAllAssets,
    getAssetById,
    createAsset,
    updateAsset,
    deleteAsset
};