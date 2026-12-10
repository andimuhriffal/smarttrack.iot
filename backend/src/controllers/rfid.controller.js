const crypto = require('crypto');
const deviceModel = require('../models/device.model');
const assetModel = require('../models/asset.model');
const assetLogModel = require('../models/assetLog.model');
const { pool } = require('../config/database');
const { normalizeRfidUid } = require('../utils/rfid');

// --- Pendaftaran kartu (scan-to-register, form Tambah Aset) ---
// latestScan: UID terakhir yang dipindai reader (baru maupun sudah
// terdaftar). scanSessionExpiresAt: batas sesi pendaftaran 60 detik.
// Selama sesi aktif, kartu baru dibalas LED hijau sebagai konfirmasi
// bahwa kartunya terbaca dan UID-nya siap diambil frontend.
let latestScan = null; // { rfid_uid, scanned_at, isNew }
let scanSessionExpiresAt = 0;
const SCAN_SESSION_MS = 60000;

function isScanSessionActive() {
    return Date.now() < scanSessionExpiresAt;
}

// Autentikasi perangkat: device_code + header X-Device-Key yang
// hash SHA-256-nya cocok dengan api_key_hash terdaftar.
async function authenticateDevice(device_code, apiKey) {
    if (!device_code || !apiKey) return null;
    const device = await deviceModel.getDeviceByCode(device_code);
    const keyHash = crypto.createHash('sha256').update(String(apiKey)).digest('hex');
    if (!device || !device.api_key_hash || device.api_key_hash !== keyHash) return null;
    return device;
}

// Inti pemrosesan satu pemindaian RFID. Dipakai jalur Wi-Fi lama
// (POST /rfid/scan) dan jalur USB Bridge (POST /devices/events)
// supaya aturan izin, log, dan indikator LED/buzzer selalu sama.
async function processScan(device, rfid_uid, scanned_at) {
    await deviceModel.heartbeat(device.device_code);
    const [assetRows] = await pool.execute(
        'SELECT * FROM assets WHERE rfid_uid = ? LIMIT 1',
        [rfid_uid]
    );
    const asset = assetRows[0] || null;

    // Rekam pemindaian terakhir untuk fitur scan-to-register.
    // isNew=false berarti kartu sudah tertaut ke aset lain.
    latestScan = {
        rfid_uid,
        scanned_at: new Date().toISOString(),
        isNew: !asset
    };

    // UID tidak terdaftar sebagai aset perusahaan -> abaikan sepenuhnya:
    // tidak dicatat ke asset_logs dan tidak memicu alarm. Karyawan yang
    // lewat sambil membawa kartu identitas (bukan aset) akan membuat
    // alarm berbunyi terus-menerus kalau UID tak dikenal ikut diproses.
    // Hanya UID aset terdaftar yang divalidasi dan dicatat.
    if (!asset) {
        // Kalau sedang ada sesi pendaftaran kartu, beri konfirmasi
        // LED hijau (kartu terbaca, UID sudah direkam di latestScan).
        // Di luar sesi, tetap diabaikan (tanpa LED/buzzer) seperti biasa.
        const registering = isScanSessionActive();
        return {
            success: true,
            result: 'tidak dikenal',
            asset: null,
            reason: null,
            action: registering ? { led: 'hijau', buzzer: 'off' } : { led: 'off', buzzer: 'off' },
            data: null
        };
    }

    let result = 'ditolak';
    let reason = null;
    const [permissionRows] = await pool.execute(
        `SELECT id FROM asset_permissions
         WHERE asset_id = ? AND status = 'disetujui' AND returned_at IS NULL
           AND valid_from <= NOW() AND valid_until >= NOW()
         ORDER BY valid_until DESC LIMIT 1`,
        [asset.id]
    );
    if (permissionRows.length) {
        result = 'diizinkan';
    } else {
        const [expiredRows] = await pool.execute(
            `SELECT id FROM asset_permissions
             WHERE asset_id = ? AND status = 'disetujui' AND returned_at IS NULL AND valid_until < NOW()
             LIMIT 1`,
            [asset.id]
        );
        reason = expiredRows.length ? 'izin_kedaluwarsa' : 'tanpa_izin';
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

    return {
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
    };
}

async function scan(req, res) {
    const { device_code, scanned_at } = req.body || {};
    const rfid_uid = normalizeRfidUid(req.body?.rfid_uid);
    const apiKey = req.headers['x-device-key'];
    if (!device_code || !rfid_uid || !apiKey) {
        return res.status(400).json({ success: false, message: 'device_code, rfid_uid, dan X-Device-Key wajib diisi' });
    }
    const device = await authenticateDevice(device_code, apiKey);
    if (!device) {
        return res.status(401).json({ success: false, message: 'API key perangkat ditolak' });
    }
    const payload = await processScan(device, rfid_uid, scanned_at);
    return res.status(200).json(payload);
}

// Penerima event dari USB Bridge (ESP32 -> USB Serial -> Bridge).
// Idempoten berdasarkan event_id: pengiriman ulang event yang sama
// (mis. ACK hilang) tidak membuat log ganda; Bridge menerima hasil
// pemrosesan pertama sehingga ESP32 berhenti mengirim ulang.
async function deviceEvent(req, res) {
    const { device_code, event_id, scanned_at } = req.body || {};
    const rfid_uid = normalizeRfidUid(req.body?.uid || req.body?.rfid_uid);
    const apiKey = req.headers['x-device-key'];
    if (!device_code || !event_id || !rfid_uid || !apiKey) {
        return res.status(400).json({
            success: false,
            message: 'device_code, event_id, uid, dan X-Device-Key wajib diisi'
        });
    }
    const device = await authenticateDevice(device_code, apiKey);
    if (!device) {
        return res.status(401).json({ success: false, message: 'API key perangkat ditolak' });
    }

    const [existing] = await pool.execute(
        'SELECT event_id, result, action_led, action_buzzer FROM device_events WHERE event_id = ? LIMIT 1',
        [String(event_id)]
    );
    if (existing.length) {
        const prev = existing[0];
        return res.status(200).json({
            success: true,
            event_id: prev.event_id,
            duplicate: true,
            result: prev.result,
            action: { led: prev.action_led, buzzer: prev.action_buzzer },
            message: 'Event sudah tersimpan sebelumnya'
        });
    }

    const payload = await processScan(device, rfid_uid, scanned_at);
    try {
        await pool.execute(
            `INSERT INTO device_events
             (event_id, device_id, rfid_uid, result, action_led, action_buzzer)
             VALUES (?, ?, ?, ?, ?, ?)`,
            [
                String(event_id),
                device.id,
                rfid_uid,
                payload.result,
                payload.action?.led || 'off',
                payload.action?.buzzer || 'off'
            ]
        );
    } catch (error) {
        // Balapan dua pengiriman bersamaan: unique event_id menolak
        // yang kedua; perlakukan sebagai duplikat, bukan error.
        if (error.code !== 'ER_DUP_ENTRY') throw error;
        return res.status(200).json({
            success: true,
            event_id: String(event_id),
            duplicate: true,
            result: payload.result,
            action: payload.action,
            message: 'Event sudah tersimpan sebelumnya'
        });
    }

    return res.status(201).json({
        success: true,
        event_id: String(event_id),
        duplicate: false,
        result: payload.result,
        reason: payload.reason,
        asset: payload.asset,
        action: payload.action,
        message: 'Event berhasil disimpan'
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
    const pending = Number(req.body?.pending_events);
    await deviceModel.heartbeat(
        device_code,
        Number.isFinite(pending) && pending >= 0 ? Math.floor(pending) : null
    );
    return res.status(200).json({ success: true, message: 'Heartbeat diterima' });
}

// Mulai sesi pendaftaran kartu (60 detik). Dipanggil frontend saat
// pengguna menekan tombol 'Scan Kartu' di form Tambah Aset.
async function startScanSession(req, res) {
    scanSessionExpiresAt = Date.now() + SCAN_SESSION_MS;
    latestScan = null; // buang hasil lama supaya tidak terambil yang basi
    return res.status(200).json({
        success: true,
        message: 'Sesi scan kartu dimulai (60 detik). Tempelkan kartu ke reader.',
        data: { expiresAt: new Date(scanSessionExpiresAt).toISOString() }
    });
}

// UID terakhir yang dipindai reader (untuk diisi ke form Tambah Aset).
async function getLatestScan(req, res) {
    return res.status(200).json({ success: true, data: latestScan });
}

module.exports = { scan, deviceEvent, heartbeat, startScanSession, getLatestScan };
