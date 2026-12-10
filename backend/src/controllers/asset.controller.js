const assetModel = require('../models/asset.model');
const assetStatusHistoryModel =
    require('../models/assetStatusHistory.model');
const {
    ASSET_STATUSES,
    canTransition,
    transitionAssetStatus
} = require('../utils/assetStatus');
const { pool } = require('../config/database');

const STATUS_MESSAGE =
    'Status aset harus tersedia, dipinjam, menunggu_verifikasi, rusak, atau Perbaikan';

async function getAssets(req, res) {
    try {
        const assets = await assetModel.getAllAssets(req.query.search);

        return res.status(200).json({
            success: true,
            message: 'Data asset berhasil diambil',
            data: assets
        });

    } catch (error) {
        console.error('Get assets error:', error);

        return res.status(500).json({
            success: false,
            message: 'Gagal mengambil data asset'
        });
    }
}

async function getAssetById(req, res) {
    try {
        const { id } = req.params;

        const asset = await assetModel.getAssetById(id);

        if (!asset) {
            return res.status(404).json({
                success: false,
                message: 'Asset tidak ditemukan'
            });
        }

        return res.status(200).json({
            success: true,
            message: 'Data asset berhasil diambil',
            data: asset
        });

    } catch (error) {
        console.error('Get asset by id error:', error);

        return res.status(500).json({
            success: false,
            message: 'Gagal mengambil data asset'
        });
    }
}

async function getAssetHistory(req, res) {
    try {
        const asset = await assetModel.getAssetById(req.params.id);
        if (!asset) {
            return res.status(404).json({
                success: false,
                message: 'Asset tidak ditemukan'
            });
        }
        const history =
            await assetStatusHistoryModel.getHistoryByAsset(req.params.id);
        return res.status(200).json({
            success: true,
            message: 'Riwayat status aset berhasil diambil',
            data: history
        });
    } catch (error) {
        console.error('Get asset history error:', error);
        return res.status(500).json({
            success: false,
            message: 'Gagal mengambil riwayat status aset'
        });
    }
}

async function createAsset(req, res) {
    try {
        const assetData = req.body;

        if (!assetData || !String(assetData.asset_code || '').trim() ||
            !String(assetData.asset_name || '').trim()) {
            return res.status(400).json({
                success: false,
                message: 'Kode aset dan nama aset wajib diisi'
            });
        }
        if (assetData.status && !ASSET_STATUSES.includes(assetData.status)) {
            return res.status(400).json({
                success: false,
                message: STATUS_MESSAGE
            });
        }

        const asset = await assetModel.createAsset(assetData);
        await transitionAssetStatus(pool, {
            assetId: asset.id,
            fromStatus: null,
            toStatus: asset.status,
            changedBy: req.user.id,
            reason: 'Aset dibuat'
        }).catch(() => {});

        return res.status(201).json({
            success: true,
            message: 'Asset berhasil ditambahkan',
            data: asset
        });

    } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({
                success: false,
                message: 'Kode aset atau UID RFID sudah digunakan'
            });
        }
        console.error('Create asset error:', error);

        return res.status(500).json({
            success: false,
            message: 'Gagal menambahkan asset'
        });
    }
}

async function updateAsset(req, res) {
    try {
        const { id } = req.params;
        const assetData = req.body;
        if (assetData.status && !ASSET_STATUSES.includes(assetData.status)) {
            return res.status(400).json({
                success: false,
                message: STATUS_MESSAGE
            });
        }

        const existingAsset = await assetModel.getAssetById(id);

        if (!existingAsset) {
            return res.status(404).json({
                success: false,
                message: 'Asset tidak ditemukan'
            });
        }

        // Perubahan status manual oleh admin tetap mengikuti aturan
        // transisi, supaya status tidak melompat sembarangan.
        if (assetData.status &&
            assetData.status !== existingAsset.status &&
            !canTransition(existingAsset.status, assetData.status)) {
            return res.status(400).json({
                success: false,
                message: `Status tidak bisa berubah dari ${existingAsset.status.replace(/_/g, ' ')} ke ${assetData.status.replace(/_/g, ' ')}`
            });
        }

        const merged = {
            asset_code: assetData.asset_code ?? existingAsset.asset_code,
            asset_name: assetData.asset_name ?? existingAsset.asset_name,
            category: assetData.category ?? existingAsset.category,
            room: assetData.room ?? existingAsset.room,
            description: assetData.description ?? existingAsset.description,
            rfid_uid: assetData.rfid_uid ?? existingAsset.rfid_uid,
            condition: assetData.condition ?? existingAsset.condition,
            status: assetData.status ?? existingAsset.status
        };
        const asset = await assetModel.updateAsset(id, merged);

        if (merged.status !== existingAsset.status) {
            await pool.execute(
                `INSERT INTO asset_status_history
                    (asset_id, from_status, to_status, changed_by, reason)
                 VALUES (?, ?, ?, ?, ?)`,
                [id, existingAsset.status, merged.status, req.user.id,
                 'Diubah manual oleh admin']
            );
        }

        return res.status(200).json({
            success: true,
            message: 'Asset berhasil diperbarui',
            data: asset
        });

    } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({
                success: false,
                message: 'Kode aset atau UID RFID sudah digunakan'
            });
        }
        console.error('Update asset error:', error);

        return res.status(500).json({
            success: false,
            message: 'Gagal memperbarui asset'
        });
    }
}

async function deleteAsset(req, res) {
    try {
        const { id } = req.params;

        const existingAsset = await assetModel.getAssetById(id);

        if (!existingAsset) {
            return res.status(404).json({
                success: false,
                message: 'Asset tidak ditemukan'
            });
        }

        await assetModel.deleteAsset(id);

        return res.status(200).json({
            success: true,
            message: 'Asset berhasil dihapus'
        });

    } catch (error) {
        console.error('Delete asset error:', error);

        return res.status(500).json({
            success: false,
            message: 'Gagal menghapus asset'
        });
    }
}

async function linkRfid(req, res) {
    try {
        const { id } = req.params;
        const rfid_uid = String(req.body?.rfid_uid || '').trim();

        if (!rfid_uid) {
            return res.status(400).json({
                success: false,
                message: 'UID RFID wajib diisi'
            });
        }

        const existingAsset = await assetModel.getAssetById(id);
        if (!existingAsset) {
            return res.status(404).json({
                success: false,
                message: 'Asset tidak ditemukan'
            });
        }

        const asset = await assetModel.linkRfid(id, rfid_uid);
        return res.status(200).json({
            success: true,
            message: 'UID RFID berhasil ditautkan',
            data: asset
        });
    } catch (error) {
        if (error.code === 'RFID_DUPLICATE') {
            return res.status(409).json({
                success: false,
                message: error.message
            });
        }
        console.error('Link RFID error:', error);
        return res.status(500).json({
            success: false,
            message: 'Gagal menautkan UID RFID'
        });
    }
}

module.exports = {
    getAssets,
    getAssetById,
    getAssetHistory,
    createAsset,
    updateAsset,
    deleteAsset,
    linkRfid
};
