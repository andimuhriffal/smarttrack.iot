const { pool } = require('../config/database');

// Riwayat kerusakan aset. Sistem hanya mencatat peminjam yang terkait
// dengan peminjaman; penetapan tanggung jawab berdasarkan hasil
// pemeriksaan admin (inspection_result), bukan otomatis dari peminjam.
const DAMAGE_SELECT = `
    SELECT d.*,
           a.asset_code, a.asset_name,
           reporter.name AS reported_by_name,
           inspector.name AS inspected_by_name,
           p.requested_by AS borrower_id,
           borrower.name AS borrower_name,
           p.borrowed_at, p.returned_at
    FROM asset_damages d
    LEFT JOIN assets a ON a.id = d.asset_id
    LEFT JOIN users reporter ON reporter.id = d.reported_by
    LEFT JOIN users inspector ON inspector.id = d.inspected_by
    LEFT JOIN asset_permissions p ON p.id = d.permission_id
    LEFT JOIN users borrower ON borrower.id = p.requested_by
`;

async function getAllDamages() {
    const [rows] = await pool.execute(
        `${DAMAGE_SELECT} ORDER BY d.reported_at DESC, d.id DESC`
    );
    return rows;
}

async function getDamageById(id) {
    const [rows] = await pool.execute(
        `${DAMAGE_SELECT} WHERE d.id = ? LIMIT 1`,
        [id]
    );
    return rows[0] || null;
}

async function createDamage(executor, {
    asset_id,
    permission_id = null,
    reported_by = null,
    condition_before = null,
    condition_after = null,
    damage_description = null
}) {
    const db = executor || pool;
    const [result] = await db.execute(
        `INSERT INTO asset_damages
            (asset_id, permission_id, reported_by, condition_before,
             condition_after, damage_description)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [asset_id, permission_id, reported_by, condition_before,
         condition_after, damage_description]
    );
    return result.insertId;
}

async function updateDamage(id, data) {
    const fields = [];
    const values = [];
    for (const [column, value] of Object.entries(data)) {
        if (['inspection_result', 'inspected_by', 'inspected_at',
             'status'].includes(column)) {
            fields.push(`${column} = ?`);
            values.push(value);
        }
    }
    if (!fields.length) return getDamageById(id);
    values.push(id);
    await pool.execute(
        `UPDATE asset_damages SET ${fields.join(', ')} WHERE id = ?`,
        values
    );
    return getDamageById(id);
}

async function getLatestOpenDamage(assetId) {
    const [rows] = await pool.execute(
        `SELECT * FROM asset_damages
         WHERE asset_id = ? AND status != 'selesai'
         ORDER BY reported_at DESC, id DESC
         LIMIT 1`,
        [assetId]
    );
    return rows[0] || null;
}

module.exports = {
    getAllDamages,
    getDamageById,
    createDamage,
    updateDamage,
    getLatestOpenDamage
};
