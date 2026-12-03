const { pool } = require('../config/database');

async function getAllAssetPermissions(filters = {}) {
    const clauses = [];
    const values = [];
    if (filters.requested_by) {
        clauses.push('p.requested_by = ?');
        values.push(filters.requested_by);
    }
    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const [rows] = await pool.execute(
        `SELECT p.*, u.name AS requester_name
         FROM asset_permissions p
         LEFT JOIN users u ON u.id = p.requested_by
         ${where}
         ORDER BY p.created_at DESC`,
        values
    );
    return rows;
}

async function getAssetPermissionById(id) {
    const [rows] = await pool.execute(
        `SELECT p.*, u.name AS requester_name
         FROM asset_permissions p
         LEFT JOIN users u ON u.id = p.requested_by
         WHERE p.id = ? LIMIT 1`,
        [id]
    );
    return rows[0] || null;
}

async function createAssetPermission({
    asset_id,
    requested_by,
    reason,
    status = 'pending',
    valid_from,
    valid_until,
    approved_by = null,
    reject_reason = null
}) {
    const [result] = await pool.execute(
        `INSERT INTO asset_permissions
         (asset_id, requested_by, reason, status, valid_from, valid_until, approved_by, reject_reason)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [asset_id, requested_by, reason, status, valid_from, valid_until, approved_by, reject_reason]
    );
    return getAssetPermissionById(result.insertId);
}

async function updateAssetPermission(id, data) {
    const fields = [];
    const values = [];
    for (const [column, value] of Object.entries(data)) {
        if (['asset_id', 'requested_by', 'reason', 'status', 'valid_from',
             'valid_until', 'approved_by', 'reject_reason'].includes(column)) {
            fields.push(`${column} = ?`);
            values.push(value);
        }
    }
    if (!fields.length) return getAssetPermissionById(id);
    values.push(id);
    await pool.execute(
        `UPDATE asset_permissions SET ${fields.join(', ')} WHERE id = ?`,
        values
    );
    return getAssetPermissionById(id);
}

async function deleteAssetPermission(id) {
    const [result] = await pool.execute('DELETE FROM asset_permissions WHERE id = ?', [id]);
    return result.affectedRows > 0;
}

module.exports = {
    getAllAssetPermissions,
    getAssetPermissionById,
    createAssetPermission,
    updateAssetPermission,
    deleteAssetPermission
};