const { pool } = require('../config/database');
const { toMysqlDatetime } = require('../utils/datetime');

const MAINTENANCE_SELECT = `
    SELECT m.*,
           a.asset_code, a.asset_name, a.status AS asset_status,
           approver.name AS approved_by_name
    FROM asset_maintenances m
    LEFT JOIN assets a ON a.id = m.asset_id
    LEFT JOIN users approver ON approver.id = m.approved_by
`;

async function getAllMaintenances() {
    const [rows] = await pool.execute(
        `${MAINTENANCE_SELECT} ORDER BY m.started_at DESC, m.id DESC`
    );
    return rows;
}

async function getMaintenanceById(id) {
    const [rows] = await pool.execute(
        `${MAINTENANCE_SELECT} WHERE m.id = ? LIMIT 1`,
        [id]
    );
    return rows[0] || null;
}

async function createMaintenance(executor, {
    asset_id,
    damage_id = null,
    technician = null,
    action_description = null,
    started_at = null
}) {
    const db = executor || pool;
    const [result] = await db.execute(
        `INSERT INTO asset_maintenances
            (asset_id, damage_id, technician, action_description,
             started_at, status)
         VALUES (?, ?, ?, ?, COALESCE(?, NOW()), 'berlangsung')`,
        [asset_id, damage_id, technician, action_description, toMysqlDatetime(started_at)]
    );
    return result.insertId;
}

async function updateMaintenance(executor, id, data) {
    const db = executor || pool;
    const fields = [];
    const values = [];
    for (const [column, value] of Object.entries(data)) {
        if (['technician', 'action_description', 'started_at',
             'finished_at', 'status', 'approved_by'].includes(column)) {
            fields.push(`${column} = ?`);
            values.push(
                ['started_at', 'finished_at'].includes(column)
                    ? toMysqlDatetime(value)
                    : value
            );
        }
    }
    if (!fields.length) return;
    values.push(id);
    await db.execute(
        `UPDATE asset_maintenances SET ${fields.join(', ')} WHERE id = ?`,
        values
    );
}

module.exports = {
    getAllMaintenances,
    getMaintenanceById,
    createMaintenance,
    updateMaintenance
};
