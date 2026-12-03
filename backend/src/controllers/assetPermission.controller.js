const assetPermissionModel = require('../models/assetPermission.model');

async function getAssetPermissions(req, res) {
    try {
        const filters = req.user.role === 'admin'
            ? {}
            : { requested_by: req.user.id };
        const permissions =
            await assetPermissionModel.getAllAssetPermissions(filters);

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
        if (req.user.role !== 'admin' &&
            permission.requested_by !== req.user.id) {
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
        if (!permissionData?.asset_id || !permissionData?.reason ||
            !permissionData?.valid_from || !permissionData?.valid_until) {
            return res.status(400).json({
                success: false,
                message: 'Aset, alasan, tanggal mulai, dan tanggal selesai wajib diisi'
            });
        }
        if (new Date(permissionData.valid_until) <= new Date(permissionData.valid_from)) {
            return res.status(400).json({
                success: false,
                message: 'Tanggal selesai harus setelah tanggal mulai'
            });
        }

        const permission =
            await assetPermissionModel.createAssetPermission(
                {
                    ...permissionData,
                    requested_by: req.user.id,
                    status: 'pending'
                }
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

async function approveAssetPermission(req, res) {
    try {
        const permission = await assetPermissionModel.getAssetPermissionById(req.params.id);
        if (!permission) {
            return res.status(404).json({ success: false, message: 'Permohonan tidak ditemukan' });
        }
        if (permission.status !== 'pending') {
            return res.status(400).json({ success: false, message: 'Hanya permohonan pending yang bisa disetujui' });
        }
        const updated = await assetPermissionModel.updateAssetPermission(req.params.id, {
            status: 'disetujui',
            approved_by: req.user.id,
            reject_reason: null
        });
        return res.status(200).json({ success: true, message: 'Permohonan disetujui', data: updated });
    } catch (error) {
        console.error('Approve permission error:', error);
        return res.status(500).json({ success: false, message: 'Gagal menyetujui permohonan' });
    }
}

async function rejectAssetPermission(req, res) {
    try {
        const reason = String(req.body?.reason || '').trim();
        if (!reason) {
            return res.status(400).json({ success: false, message: 'Alasan penolakan wajib diisi' });
        }
        const permission = await assetPermissionModel.getAssetPermissionById(req.params.id);
        if (!permission) {
            return res.status(404).json({ success: false, message: 'Permohonan tidak ditemukan' });
        }
        if (permission.status !== 'pending') {
            return res.status(400).json({ success: false, message: 'Hanya permohonan pending yang bisa ditolak' });
        }
        const updated = await assetPermissionModel.updateAssetPermission(req.params.id, {
            status: 'ditolak',
            approved_by: req.user.id,
            reject_reason: reason
        });
        return res.status(200).json({ success: true, message: 'Permohonan ditolak', data: updated });
    } catch (error) {
        console.error('Reject permission error:', error);
        return res.status(500).json({ success: false, message: 'Gagal menolak permohonan' });
    }
}

module.exports = {
    getAssetPermissions,
    getAssetPermissionById,
    createAssetPermission,
    updateAssetPermission,
    deleteAssetPermission,
    approveAssetPermission,
    rejectAssetPermission
};