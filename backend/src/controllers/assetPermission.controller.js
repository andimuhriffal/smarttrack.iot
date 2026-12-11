const assetPermissionModel = require('../models/assetPermission.model');
const assetModel = require('../models/asset.model');
const assetDamageModel = require('../models/assetDamage.model');
const { pool } = require('../config/database');
const { transitionAssetStatus } = require('../utils/assetStatus');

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

        // Aset yang tidak tersedia tidak dapat dipinjam.
        const asset = await assetModel.getAssetById(permissionData.asset_id);
        if (!asset) {
            return res.status(404).json({
                success: false,
                message: 'Aset tidak ditemukan'
            });
        }
        if (asset.status !== 'tersedia') {
            return res.status(409).json({
                success: false,
                message: `Aset sedang ${asset.status.replace(/_/g, ' ')} dan tidak dapat dipinjam`
            });
        }

        const permission =
            await assetPermissionModel.createAssetPermission(
                {
                    asset_id: permissionData.asset_id,
                    reason: permissionData.reason,
                    valid_from: permissionData.valid_from,
                    valid_until: permissionData.valid_until,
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

// Persetujuan peminjaman: transaksi + kunci baris aset supaya dua
// peminjaman tidak bisa mengambil aset yang sama bersamaan.
// Aset tersedia -> dipinjam.
async function approveAssetPermission(req, res) {
    const connection = await pool.getConnection();
    try {
        await connection.beginTransaction();

        const [permRows] = await connection.execute(
            'SELECT * FROM asset_permissions WHERE id = ? FOR UPDATE',
            [req.params.id]
        );
        const permission = permRows[0];
        if (!permission) {
            await connection.rollback();
            return res.status(404).json({ success: false, message: 'Permohonan tidak ditemukan' });
        }
        if (permission.status !== 'pending') {
            await connection.rollback();
            return res.status(400).json({ success: false, message: 'Hanya permohonan pending yang bisa disetujui' });
        }

        const [assetRows] = await connection.execute(
            'SELECT * FROM assets WHERE id = ? FOR UPDATE',
            [permission.asset_id]
        );
        const asset = assetRows[0];
        if (!asset) {
            await connection.rollback();
            return res.status(404).json({ success: false, message: 'Aset tidak ditemukan' });
        }
        if (asset.status !== 'tersedia') {
            await connection.rollback();
            return res.status(409).json({
                success: false,
                message: `Aset sedang ${asset.status.replace(/_/g, ' ')} dan tidak dapat dipinjam`
            });
        }

        const updated = await assetPermissionModel.updateAssetPermission(
            req.params.id,
            {
                status: 'disetujui',
                approved_by: req.user.id,
                reject_reason: null,
                borrowed_at: new Date(),
                condition_before: asset.condition || 'Baik'
            },
            connection
        );

        await transitionAssetStatus(connection, {
            assetId: asset.id,
            fromStatus: asset.status,
            toStatus: 'dipinjam',
            changedBy: req.user.id,
            reason: 'Peminjaman disetujui',
            referenceType: 'permission',
            referenceId: permission.id
        });

        await connection.commit();
        return res.status(200).json({ success: true, message: 'Permohonan disetujui', data: updated });
    } catch (error) {
        await connection.rollback();
        console.error('Approve permission error:', error);
        return res.status(500).json({ success: false, message: 'Gagal menyetujui permohonan' });
    } finally {
        connection.release();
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

// Pengembalian aset oleh peminjam (atau admin). Peminjam melaporkan
// kondisi fisik: baik atau rusak (deskripsi wajib bila rusak).
// Aset dipinjam -> menunggu_verifikasi.
async function returnAsset(req, res) {
    const condition = String(req.body?.condition || '').trim().toLowerCase();
    const damageDescription =
        String(req.body?.damage_description || '').trim();

    if (!['baik', 'rusak'].includes(condition)) {
        return res.status(400).json({
            success: false,
            message: 'Kondisi aset wajib dipilih: baik atau rusak'
        });
    }
    if (condition === 'rusak' && !damageDescription) {
        return res.status(400).json({
            success: false,
            message: 'Deskripsi kerusakan wajib diisi bila kondisi rusak'
        });
    }

    const connection = await pool.getConnection();
    try {
        await connection.beginTransaction();

        const [permRows] = await connection.execute(
            'SELECT * FROM asset_permissions WHERE id = ? FOR UPDATE',
            [req.params.id]
        );
        const permission = permRows[0];
        if (!permission ||
            (req.user.role !== 'admin' &&
             permission.requested_by !== req.user.id)) {
            await connection.rollback();
            return res.status(404).json({ success: false, message: 'Permohonan tidak ditemukan' });
        }
        if (permission.status !== 'disetujui' || permission.returned_at) {
            await connection.rollback();
            return res.status(400).json({
                success: false,
                message: 'Aset ini tidak sedang dalam peminjaman aktif'
            });
        }

        const [assetRows] = await connection.execute(
            'SELECT * FROM assets WHERE id = ? FOR UPDATE',
            [permission.asset_id]
        );
        const asset = assetRows[0];

        // Pengembalian hanya dicatat admin, jadi langsung final tanpa
        // verifikasi terpisah: baik -> tersedia, rusak -> rusak dan
        // langsung masuk riwayat kerusakan.
        const now = new Date();
        const updated = await assetPermissionModel.updateAssetPermission(
            req.params.id,
            {
                returned_at: now,
                return_condition: condition,
                damage_description:
                    condition === 'rusak' ? damageDescription : null,
                verified_by: req.user.id,
                verified_at: now
            },
            connection
        );

        if (asset) {
            if (condition === 'rusak') {
                await connection.execute(
                    'UPDATE assets SET `condition` = ? WHERE id = ?',
                    ['Rusak', asset.id]
                );
                await transitionAssetStatus(connection, {
                    assetId: asset.id,
                    fromStatus: asset.status,
                    toStatus: 'rusak',
                    changedBy: req.user.id,
                    reason: 'Aset dikembalikan dalam kondisi rusak',
                    referenceType: 'permission',
                    referenceId: permission.id
                });
                await assetDamageModel.createDamage(connection, {
                    asset_id: asset.id,
                    permission_id: permission.id,
                    reported_by: permission.requested_by,
                    condition_before: permission.condition_before,
                    condition_after: 'Rusak',
                    damage_description: damageDescription
                });
            } else {
                await connection.execute(
                    'UPDATE assets SET `condition` = ? WHERE id = ?',
                    ['Baik', asset.id]
                );
                await transitionAssetStatus(connection, {
                    assetId: asset.id,
                    fromStatus: asset.status,
                    toStatus: 'tersedia',
                    changedBy: req.user.id,
                    reason: 'Aset dikembalikan dalam kondisi baik',
                    referenceType: 'permission',
                    referenceId: permission.id
                });
            }
        }

        await connection.commit();
        return res.status(200).json({
            success: true,
            message: condition === 'rusak'
                ? 'Pengembalian tercatat, aset masuk riwayat kerusakan'
                : 'Pengembalian tercatat, aset kembali tersedia',
            data: updated
        });
    } catch (error) {
        await connection.rollback();
        console.error('Return asset error:', error);
        return res.status(500).json({ success: false, message: 'Gagal mencatat pengembalian' });
    } finally {
        connection.release();
    }
}

// Verifikasi pengembalian oleh admin. Kondisi baik -> aset tersedia.
// Kondisi rusak -> aset rusak + baris riwayat kerusakan dibuat.
// Sistem mencatat peminjam terkait, bukan menyimpulkan penyebab.
async function verifyReturn(req, res) {
    const result = String(req.body?.result || '').trim().toLowerCase();
    const note = String(req.body?.note || '').trim();

    if (result && !['baik', 'rusak'].includes(result)) {
        return res.status(400).json({
            success: false,
            message: 'Hasil verifikasi harus baik atau rusak'
        });
    }

    const connection = await pool.getConnection();
    try {
        await connection.beginTransaction();

        const [permRows] = await connection.execute(
            'SELECT * FROM asset_permissions WHERE id = ? FOR UPDATE',
            [req.params.id]
        );
        const permission = permRows[0];
        if (!permission) {
            await connection.rollback();
            return res.status(404).json({ success: false, message: 'Permohonan tidak ditemukan' });
        }
        if (!permission.returned_at || permission.verified_at) {
            await connection.rollback();
            return res.status(400).json({
                success: false,
                message: 'Pengembalian ini tidak menunggu verifikasi'
            });
        }

        const finalCondition = result || permission.return_condition || 'baik';

        const [assetRows] = await connection.execute(
            'SELECT * FROM assets WHERE id = ? FOR UPDATE',
            [permission.asset_id]
        );
        const asset = assetRows[0];

        const updated = await assetPermissionModel.updateAssetPermission(
            req.params.id,
            {
                verified_by: req.user.id,
                verified_at: new Date(),
                verification_note: note || null
            },
            connection
        );

        if (asset) {
            if (finalCondition === 'rusak') {
                await connection.execute(
                    'UPDATE assets SET `condition` = ? WHERE id = ?',
                    ['Rusak', asset.id]
                );
                await transitionAssetStatus(connection, {
                    assetId: asset.id,
                    fromStatus: asset.status,
                    toStatus: 'rusak',
                    changedBy: req.user.id,
                    reason: 'Verifikasi pengembalian: kondisi rusak',
                    referenceType: 'permission',
                    referenceId: permission.id
                });
                await assetDamageModel.createDamage(connection, {
                    asset_id: asset.id,
                    permission_id: permission.id,
                    reported_by: permission.requested_by,
                    condition_before: permission.condition_before,
                    condition_after: 'Rusak',
                    damage_description:
                        permission.damage_description || note || null
                });
            } else {
                await connection.execute(
                    'UPDATE assets SET `condition` = ? WHERE id = ?',
                    ['Baik', asset.id]
                );
                await transitionAssetStatus(connection, {
                    assetId: asset.id,
                    fromStatus: asset.status,
                    toStatus: 'tersedia',
                    changedBy: req.user.id,
                    reason: 'Verifikasi pengembalian: kondisi baik',
                    referenceType: 'permission',
                    referenceId: permission.id
                });
            }
        }

        await connection.commit();
        return res.status(200).json({
            success: true,
            message: finalCondition === 'rusak'
                ? 'Verifikasi selesai, aset berstatus rusak'
                : 'Verifikasi selesai, aset kembali tersedia',
            data: updated
        });
    } catch (error) {
        await connection.rollback();
        console.error('Verify return error:', error);
        return res.status(500).json({ success: false, message: 'Gagal memverifikasi pengembalian' });
    } finally {
        connection.release();
    }
}


// Peminjam membatalkan peminjaman (tidak jadi meminjam). Aset yang
// sudah berstatus dipinjam langsung kembali tersedia.
async function cancelPermission(req, res) {
    const connection = await pool.getConnection();
    try {
        await connection.beginTransaction();
        const [permRows] = await connection.execute(
            'SELECT * FROM asset_permissions WHERE id = ? FOR UPDATE',
            [req.params.id]
        );
        const permission = permRows[0];
        if (!permission || permission.requested_by !== req.user.id) {
            await connection.rollback();
            return res.status(404).json({ success: false, message: 'Permohonan tidak ditemukan' });
        }
        if (!['pending', 'disetujui'].includes(permission.status) || permission.returned_at) {
            await connection.rollback();
            return res.status(400).json({
                success: false,
                message: 'Peminjaman ini tidak dapat dibatalkan'
            });
        }
        await connection.execute(
            "UPDATE asset_permissions SET status = 'dibatalkan' WHERE id = ?",
            [permission.id]
        );
        if (permission.status === 'disetujui') {
            const [assetRows] = await connection.execute(
                'SELECT * FROM assets WHERE id = ? FOR UPDATE',
                [permission.asset_id]
            );
            if (assetRows[0]?.status === 'dipinjam') {
                await transitionAssetStatus(connection, {
                    assetId: permission.asset_id,
                    fromStatus: 'dipinjam',
                    toStatus: 'tersedia',
                    changedBy: req.user.id,
                    reason: 'Peminjaman dibatalkan peminjam',
                    referenceType: 'permission',
                    referenceId: permission.id
                });
            }
        }
        await connection.commit();
        return res.status(200).json({ success: true, message: 'Peminjaman berhasil dibatalkan' });
    } catch (error) {
        await connection.rollback();
        console.error('Cancel permission error:', error);
        return res.status(500).json({ success: false, message: 'Gagal membatalkan peminjaman' });
    } finally {
        connection.release();
    }
}


async function clearAllPermissions(req, res) {
    try {
        const [result] = await pool.execute('DELETE FROM asset_permissions');
        return res.status(200).json({
            success: true,
            message: 'Data manajemen izin berhasil dibersihkan',
            data: { deleted: result.affectedRows }
        });
    } catch (error) {
        console.error('Clear permissions error:', error);
        return res.status(500).json({ success: false, message: 'Gagal membersihkan manajemen izin' });
    }
}

module.exports = {
    getAssetPermissions,
    getAssetPermissionById,
    createAssetPermission,
    updateAssetPermission,
    deleteAssetPermission,
    approveAssetPermission,
    rejectAssetPermission,
    returnAsset,
    verifyReturn,
    cancelPermission,
    clearAllPermissions
};
