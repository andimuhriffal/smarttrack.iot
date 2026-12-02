const assetModel = require('../models/asset.model');

async function getAssets(req, res) {
    try {
        const assets = await assetModel.getAllAssets();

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

        if (!assetData) {
            return res.status(400).json({
                success: false,
                message: 'Data asset wajib diisi'
            });
        }

        const asset = await assetModel.createAsset(assetData);

        return res.status(201).json({
            success: true,
            message: 'Asset berhasil ditambahkan',
            data: asset
        });

    } catch (error) {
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

        const existingAsset = await assetModel.getAssetById(id);

        if (!existingAsset) {
            return res.status(404).json({
                success: false,
                message: 'Asset tidak ditemukan'
            });
        }

        const asset = await assetModel.updateAsset(id, assetData);

        return res.status(200).json({
            success: true,
            message: 'Asset berhasil diperbarui',
            data: asset
        });

    } catch (error) {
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

module.exports = {
    getAssets,
    getAssetById,
    createAsset,
    updateAsset,
    deleteAsset
};