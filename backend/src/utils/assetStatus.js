const { pool } = require('../config/database');

// Status aset SmartTrack (satu sumber kebenaran untuk backend).
// tersedia -> dipinjam -> menunggu_verifikasi -> tersedia | rusak
// rusak -> perbaiki -> menunggu_verifikasi -> tersedia
const ASSET_STATUSES = [
    'tersedia',
    'dipinjam',
    'menunggu_verifikasi',
    'rusak',
    'perbaiki'
];

const ALLOWED_TRANSITIONS = {
    tersedia: ['dipinjam', 'rusak'],
    dipinjam: ['menunggu_verifikasi'],
    menunggu_verifikasi: ['tersedia', 'rusak'],
    rusak: ['perbaiki'],
    perbaiki: ['menunggu_verifikasi']
};

function isValidStatus(status) {
    return ASSET_STATUSES.includes(status);
}

function canTransition(fromStatus, toStatus) {
    if (fromStatus === toStatus) return true;
    return (ALLOWED_TRANSITIONS[fromStatus] || []).includes(toStatus);
}

// Ubah status aset + catat riwayat. `executor` bisa pool atau koneksi
// transaksi (connection dari pool.getConnection()) supaya perubahan status
// dan riwayatnya atomik dengan operasi pemanggil.
async function transitionAssetStatus(executor, {
    assetId,
    fromStatus,
    toStatus,
    changedBy = null,
    reason = null,
    referenceType = null,
    referenceId = null
}) {
    const db = executor || pool;
    await db.execute(
        'UPDATE assets SET status = ? WHERE id = ?',
        [toStatus, assetId]
    );
    await db.execute(
        `INSERT INTO asset_status_history
            (asset_id, from_status, to_status, changed_by, reason,
             reference_type, reference_id)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [assetId, fromStatus || null, toStatus, changedBy, reason,
         referenceType, referenceId]
    );
}

module.exports = {
    ASSET_STATUSES,
    ALLOWED_TRANSITIONS,
    isValidStatus,
    canTransition,
    transitionAssetStatus
};
