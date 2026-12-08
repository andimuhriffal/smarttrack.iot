const { pool } = require('../config/database');

async function getHistoryByAsset(assetId) {
    const [rows] = await pool.execute(
        `SELECT h.*, u.name AS changed_by_name
         FROM asset_status_history h
         LEFT JOIN users u ON u.id = h.changed_by
         WHERE h.asset_id = ?
         ORDER BY h.created_at DESC, h.id DESC`,
        [assetId]
    );
    return rows;
}

module.exports = {
    getHistoryByAsset
};
