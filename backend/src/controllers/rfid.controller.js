const crypto = require('crypto');
const deviceModel = require('../models/device.model');
const assetModel = require('../models/asset.model');
const assetLogModel = require('../models/assetLog.model');
const { pool } = require('../config/database');

async function scan(req, res) {
    const { device_code, rfid_uid, scanned_at } = req.body || {};
    const apiKey = req.headers['x-device-key'];
    if (!device_code || !rfid_uid || !apiKey) {
        return res.status(400).json({ success: false, message: 'device_code, rfid_uid, dan X-Device-Key wajib diisi' });
    }

    const device = await deviceModel.getDeviceByCode(device_code);
    const keyHash = crypto.createHash('sha256').update(String(apiKey)).digest('hex');
    if (!device || !device.api_key_hash || device.api_key_hash !== keyHash) {
        return res.status(401).json({ success: false, message: 'API key perangkat ditolak' });
    }

    await deviceModel.heartbeat(device_code);
    const [assetRows] = await pool.execute(
        'SELECT * FROM assets WHERE rfid_uid = ? LIMIT 1',
        [rfid_uid]
    );
    const asset = assetRows[0] || null;

    let result = 'tidak dikenal';
    let reason = null;
    if (asset) {
        const [permissionRows] = await pool.execute(
            `SELECT id FROM asset_permissions
             WHERE asset_id = ? AND status = 'disetujui'
               AND valid_from <= NOW() AND valid_until >= NOW()
             ORDER BY valid_until DESC LIMIT 1`,
            [asset.id]
        );
        if (permissionRows.length) {
            result = 'diizinkan';
        } else {
            result = 'ditolak';
            const [expiredRows] = await pool.execute(
                `SELECT id FROM asset_permissions
                 WHERE asset_id = ? AND status = 'disetujui' AND valid_until < NOW()
                 LIMIT 1`,
                [asset.id]
            );
            reason = expiredRows.length ? 'izin_kedaluwarsa' : 'tanpa_izin';
        }
    }

    const log = await assetLogModel.createAssetLog({
        rfid_uid,
        asset_id: asset?.id || null,
        device_id: device.id,
        event_type: 'scan',
        result,
        reason,
        scanned_at: scanned_at || null
    });

    return res.status(200).json({
        success: true,
        result,
        asset: asset ? {
            id: asset.id,
            asset_code: asset.asset_code,
            asset_name: asset.asset_name
        } : null,
        reason,
        action: result === 'diizinkan'
            ? { led: 'hijau', buzzer: 'off' }
            : { led: 'merah', buzzer: 'on' },
        data: log
    });
}

async function heartbeat(req, res) {
    const { device_code } = req.body || {};
    const apiKey = req.headers['x-device-key'];
    if (!device_code || !apiKey) {
        return res.status(400).json({ success: false, message: 'device_code dan X-Device-Key wajib diisi' });
    }
    const device = await deviceModel.getDeviceByCode(device_code);
    const keyHash = crypto.createHash('sha256').update(String(apiKey)).digest('hex');
    if (!device || !device.api_key_hash || device.api_key_hash !== keyHash) {
        return res.status(401).json({ success: false, message: 'API key perangkat ditolak' });
    }
    await deviceModel.heartbeat(device_code);
    return res.status(200).json({ success: true, message: 'Heartbeat diterima' });
}

module.exports = { scan, heartbeat };
