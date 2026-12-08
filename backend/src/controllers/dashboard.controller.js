const { pool } = require('../config/database');
const deviceModel = require('../models/device.model');
const assetLogModel = require('../models/assetLog.model');

async function getDashboardSummary(req, res) {
    try {
        // Segarkan dulu status perangkat (yang lama tak kirim heartbeat -> offline)
        // supaya hitungan devicesOnline di dashboard benar.
        await deviceModel.markStaleDevicesOffline();
        const [[assets]] = await pool.execute(
            `SELECT COUNT(*) AS totalAssets,
                    SUM(rfid_uid IS NOT NULL AND rfid_uid != '') AS assetsWithRfid
             FROM assets`
        );
        const [[permissions]] = await pool.execute(
            `SELECT
                SUM(status = 'disetujui' AND returned_at IS NULL AND valid_from <= NOW() AND valid_until >= NOW()) AS activePermissions,
                SUM(status = 'pending') AS pendingPermissions
             FROM asset_permissions`
        );
        const [[violations]] = await pool.execute(
            `SELECT COUNT(*) AS violationsToday
             FROM asset_logs
             WHERE result IN ('ditolak', 'tidak dikenal')
               AND scanned_at >= CURDATE()`
        );
        const [[devices]] = await pool.execute(
            `SELECT COUNT(*) AS devicesTotal,
                    SUM(device_status = 'online') AS devicesOnline
             FROM devices`
        );
        const recentLogs = await assetLogModel.getAllAssetLogs({ limit: 8 });

        return res.status(200).json({
            success: true,
            data: {
                totalAssets: Number(assets.totalAssets || 0),
                assetsWithRfid: Number(assets.assetsWithRfid || 0),
                activePermissions: Number(permissions.activePermissions || 0),
                pendingPermissions: Number(permissions.pendingPermissions || 0),
                violationsToday: Number(violations.violationsToday || 0),
                devicesOnline: Number(devices.devicesOnline || 0),
                devicesTotal: Number(devices.devicesTotal || 0),
                recentLogs
            }
        });
    } catch (error) {
        console.error('Dashboard summary error:', error);
        return res.status(500).json({ success: false, message: 'Gagal mengambil ringkasan dashboard' });
    }
}

module.exports = { getDashboardSummary };
