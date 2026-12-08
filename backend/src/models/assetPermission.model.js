const { pool } = require('../config/database');
const { toMysqlDatetime } = require('../utils/datetime');

const PERMISSION_SELECT = `
    SELECT p.*, u.name AS requester_name,
           a.asset_code, a.asset_name, a.status AS asset_status
    FROM asset_permissions p
    LEFT JOIN users u ON u.id = p.requested_by
    LEFT JOIN assets a ON a.id = p.asset_id
`;

async function getAllAssetPermissions(filters = {}) {
    const clauses = [];
    const values = [];
    if (filters.requested_by) {
        clauses.push('p.requested_by = ?');
        values.push(filters.requested_by);
    }
    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const [rows] = await pool.execute(
        `${PERMISSION_SELECT} ${where} ORDER BY p.created_at DESC`,
        values
    );
    return rows;
}

async function getAssetPermissionById(id) {
    const [rows] = await pool.execute(
        `${PERMISSION_SELECT} WHERE p.id = ? LIMIT 1`,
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
        [asset_id, requested_by, reason, status, toMysqlDatetime(valid_from), toMysqlDatetime(valid_until), approved_by, reject_reason]
    );
    return getAssetPermissionById(result.insertId);
}

async function updateAssetPermission(id, data, executor = null) {
    const db = executor || pool;
    const fields = [];
    const values = [];
    for (const [column, value] of Object.entries(data)) {
        if (['asset_id', 'requested_by', 'reason', 'status', 'valid_from',
             'valid_until', 'approved_by', 'reject_reason',
             'borrowed_at', 'condition_before', 'returned_at',
             'return_condition', 'damage_description',
             'verified_by', 'verified_at', 'verification_note'].includes(column)) {
            fields.push(`${column} = ?`);
            values.push(
                ['valid_from', 'valid_until', 'borrowed_at', 'returned_at',
                 'verified_at'].includes(column)
                    ? toMysqlDatetime(value)
                    : value
            );
        }
    }
    if (!fields.length) return getAssetPermissionById(id);
    values.push(id);
    await db.execute(
        `UPDATE asset_permissions SET ${fields.join(', ')} WHERE id = ?`,
        values
    );
    // Di dalam transaksi, baca ulang lewat koneksi yang sama.
    if (executor) {
        const [rows] = await executor.execute(
            `${PERMISSION_SELECT} WHERE p.id = ? LIMIT 1`,
            [id]
        );
        return rows[0] || null;
    }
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
