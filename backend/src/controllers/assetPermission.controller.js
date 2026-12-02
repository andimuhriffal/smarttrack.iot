const assetPermissionModel = require('../models/assetPermission.model');

async function getAssetPermissions(req, res) {
    try {
        const permissions = await assetPermissionModel.getAllAssetPermissions();

        return res.status(200).json({
            success: true,
            message: 'Data asset permission berhasil diambil',
            data: permissions
        });

    } catch (error) {
        console.error('Get asset permissions error:', error);

        return res.status(500).json({
            success: false,
            message: 'Gagal mengambil data asset permission'
        });
    }
}

async function getAssetPermissionById(req, res) {
    try {
        const { id } = req.params;

        const permission =
            await assetPermissionModel.getAssetPermissionById(id);

        if (!permission) {
            return res.status(404).json({
                success: false,
                message: 'Asset permission tidak ditemukan'
            });
        }

        return res.status(200).json({
            success: true,
            message: 'Data asset permission berhasil diambil',
            data: permission
        });

    } catch (error) {
        console.error('Get asset permission by id error:', error);

        return res.status(500).json({
            success: false,
            message: 'Gagal mengambil data asset permission'
        });
    }
}

async function createAssetPermission(req, res) {
    try {
        const permissionData = req.body;

        if (!permissionData) {
            return res.status(400).json({
                success: false,
                message: 'Data permission wajib diisi'
            });
        }

        const permission =
            await assetPermissionModel.createAssetPermission(
                permissionData
            );

        return res.status(201).json({
            success: true,
            message: 'Asset permission berhasil ditambahkan',
            data: permission
        });

    } catch (error) {
        console.error('Create asset permission error:', error);

        return res.status(500).json({
            success: false,
            message: 'Gagal menambahkan asset permission'
        });
    }
}

async function updateAssetPermission(req, res) {
    try {
        const { id } = req.params;
        const permissionData = req.body;

        const existingPermission =
            await assetPermissionModel.getAssetPermissionById(id);

        if (!existingPermission) {
            return res.status(404).json({
                success: false,
                message: 'Asset permission tidak ditemukan'
            });
        }

        const permission =
            await assetPermissionModel.updateAssetPermission(
                id,
                permissionData
            );

        return res.status(200).json({
            success: true,
            message: 'Asset permission berhasil diperbarui',
            data: permission
        });

    } catch (error) {
        console.error('Update asset permission error:', error);

        return res.status(500).json({
            success: false,
            message: 'Gagal memperbarui asset permission'
        });
    }
}

async function deleteAssetPermission(req, res) {
    try {
        const { id } = req.params;

        const existingPermission =
            await assetPermissionModel.getAssetPermissionById(id);

        if (!existingPermission) {
            return res.status(404).json({
                success: false,
                message: 'Asset permission tidak ditemukan'
            });
        }

        await assetPermissionModel.deleteAssetPermission(id);

        return res.status(200).json({
            success: true,
            message: 'Asset permission berhasil dihapus'
        });

    } catch (error) {
        console.error('Delete asset permission error:', error);

        return res.status(500).json({
            success: false,
            message: 'Gagal menghapus asset permission'
        });
    }
}

module.exports = {
    getAssetPermissions,
    getAssetPermissionById,
    createAssetPermission,
    updateAssetPermission,
    deleteAssetPermission
};