const { pool } = require('../config/database');

async function getAllAssets() {
    const [rows] = await pool.execute(
        `
        SELECT
            id,
            asset_code,
            asset_name,
            category,
            location,
            status,
            purchase_date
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
            location,
            status,
            purchase_date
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
    category,
    location,
    status,
    purchase_date
}) {
    const [result] = await pool.execute(
        `
        INSERT INTO assets
            (asset_code, asset_name, category, location, status, purchase_date)
        VALUES
            (?, ?, ?, ?, ?, ?)
        `,
        [asset_code, asset_name, category, location, status, purchase_date]
    );

    return getAssetById(result.insertId);
}

async function updateAsset(id, {
    asset_code,
    asset_name,
    category,
    location,
    status,
    purchase_date
}) {
    await pool.execute(
        `
        UPDATE assets
        SET
            asset_code = ?,
            asset_name = ?,
            category = ?,
            location = ?,
            status = ?,
            purchase_date = ?
        WHERE id = ?
        `,
        [asset_code, asset_name, category, location, status, purchase_date, id]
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