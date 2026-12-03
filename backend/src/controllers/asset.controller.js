const assetModel = require('../models/asset.model');
const ASSET_STATUSES = ['tersedia', 'keluar', 'rusak'];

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
                message: 'Status aset harus tersedia, keluar, atau rusak'
            });
        }

        const asset = await assetModel.createAsset(assetData);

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
                message: 'Status aset harus tersedia, keluar, atau rusak'
            });
        }

        const existingAsset = await assetModel.getAssetById(id);

        if (!existingAsset) {
            return res.status(404).json({
                success: false,
                message: 'Asset tidak ditemukan'
            });
        }

        const merged = {
            asset_code: assetData.asset_code ?? existingAsset.asset_code,
            asset_name: assetData.asset_name ?? existingAsset.asset_name,
            category: assetData.category ?? existingAsset.category,
            description: assetData.description ?? existingAsset.description,
            rfid_uid: assetData.rfid_uid ?? existingAsset.rfid_uid,
            condition: assetData.condition ?? existingAsset.condition,
            status: assetData.status ?? existingAsset.status
        };
        const asset = await assetModel.updateAsset(id, merged);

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
    createAsset,
    updateAsset,
    deleteAsset,
    linkRfid
};