const assetMaintenanceModel =
    require('../models/assetMaintenance.model');
const assetDamageModel = require('../models/assetDamage.model');
const { pool } = require('../config/database');
const { transitionAssetStatus } = require('../utils/assetStatus');

// Manajemen perbaikan: khusus admin.
// rusak -> Perbaikan -> menunggu_verifikasi -> tersedia (disetujui admin)
async function getMaintenances(req, res) {
    try {
        const maintenances =
            await assetMaintenanceModel.getAllMaintenances();
        return res.status(200).json({
            success: true,
            message: 'Data perbaikan berhasil diambil',
            data: maintenances
        });
    } catch (error) {
        console.error('Get maintenances error:', error);
        return res.status(500).json({
            success: false,
            message: 'Gagal mengambil data perbaikan'
        });
    }
}

async function createMaintenance(req, res) {
    const { asset_id, damage_id, technician, action_description,
            started_at } = req.body || {};
    if (!asset_id) {
        return res.status(400).json({
            success: false,
            message: 'Aset wajib dipilih'
        });
    }

    const connection = await pool.getConnection();
    try {
        await connection.beginTransaction();

        const [assetRows] = await connection.execute(
            'SELECT * FROM assets WHERE id = ? FOR UPDATE',
            [asset_id]
        );
        const asset = assetRows[0];
        if (!asset) {
            await connection.rollback();
            return res.status(404).json({
                success: false,
                message: 'Aset tidak ditemukan'
            });
        }
        if (asset.status !== 'rusak') {
            await connection.rollback();
            return res.status(409).json({
                success: false,
                message: `Perbaikan hanya bisa dimulai dari status rusak, aset sedang ${asset.status.replace(/_/g, ' ')}`
            });
        }

        let linkedDamageId = damage_id || null;
        if (!linkedDamageId) {
            const open = await assetDamageModel.getLatestOpenDamage(asset_id);
            linkedDamageId = open ? open.id : null;
        }

        const maintenanceId =
            await assetMaintenanceModel.createMaintenance(connection, {
                asset_id,
                damage_id: linkedDamageId,
                technician: technician || null,
                action_description: action_description || null,
                started_at: started_at || null
            });

        await transitionAssetStatus(connection, {
            assetId: asset.id,
            fromStatus: asset.status,
            toStatus: 'perbaiki',
            changedBy: req.user.id,
            reason: 'Perbaikan dimulai',
            referenceType: 'maintenance',
            referenceId: maintenanceId
        });

        await connection.commit();
        const created =
            await assetMaintenanceModel.getMaintenanceById(maintenanceId);
        return res.status(201).json({
            success: true,
            message: 'Perbaikan dimulai, aset berstatus Perbaikan',
            data: created
        });
    } catch (error) {
        await connection.rollback();
        console.error('Create maintenance error:', error);
        return res.status(500).json({
            success: false,
            message: 'Gagal memulai perbaikan'
        });
    } finally {
        connection.release();
    }
}

async function finishMaintenance(req, res) {
    const connection = await pool.getConnection();
    try {
        await connection.beginTransaction();

        const [rows] = await connection.execute(
            'SELECT * FROM asset_maintenances WHERE id = ? FOR UPDATE',
            [req.params.id]
        );
        const maintenance = rows[0];
        if (!maintenance) {
            await connection.rollback();
            return res.status(404).json({
                success: false,
                message: 'Data perbaikan tidak ditemukan'
            });
        }
        if (maintenance.status !== 'berlangsung') {
            await connection.rollback();
            return res.status(400).json({
                success: false,
                message: 'Perbaikan ini tidak sedang berlangsung'
            });
        }

        const [assetRows] = await connection.execute(
            'SELECT * FROM assets WHERE id = ? FOR UPDATE',
            [maintenance.asset_id]
        );
        const asset = assetRows[0];

        await assetMaintenanceModel.updateMaintenance(
            connection,
            maintenance.id,
            {
                status: 'selesai',
                finished_at: req.body?.finished_at || new Date(),
                action_description:
                    req.body?.action_description ??
                    maintenance.action_description,
                technician:
                    req.body?.technician ?? maintenance.technician
            }
        );

        if (asset && asset.status === 'perbaiki') {
            await transitionAssetStatus(connection, {
                assetId: asset.id,
                fromStatus: asset.status,
                toStatus: 'menunggu_verifikasi',
                changedBy: req.user.id,
                reason: 'Perbaikan selesai, menunggu pemeriksaan admin',
                referenceType: 'maintenance',
                referenceId: maintenance.id
            });
        }

        await connection.commit();
        const updated =
            await assetMaintenanceModel.getMaintenanceById(maintenance.id);
        return res.status(200).json({
            success: true,
            message: 'Perbaikan selesai, aset menunggu pemeriksaan',
            data: updated
        });
    } catch (error) {
        await connection.rollback();
        console.error('Finish maintenance error:', error);
        return res.status(500).json({
            success: false,
            message: 'Gagal menyelesaikan perbaikan'
        });
    } finally {
        connection.release();
    }
}

async function approveMaintenance(req, res) {
    const connection = await pool.getConnection();
    try {
        await connection.beginTransaction();

        const [rows] = await connection.execute(
            'SELECT * FROM asset_maintenances WHERE id = ? FOR UPDATE',
            [req.params.id]
        );
        const maintenance = rows[0];
        if (!maintenance) {
            await connection.rollback();
            return res.status(404).json({
                success: false,
                message: 'Data perbaikan tidak ditemukan'
            });
        }
        if (maintenance.status !== 'selesai') {
            await connection.rollback();
            return res.status(400).json({
                success: false,
                message: 'Hanya perbaikan yang sudah selesai yang bisa disetujui'
            });
        }

        const [assetRows] = await connection.execute(
            'SELECT * FROM assets WHERE id = ? FOR UPDATE',
            [maintenance.asset_id]
        );
        const asset = assetRows[0];

        await assetMaintenanceModel.updateMaintenance(
            connection,
            maintenance.id,
            { status: 'disetujui', approved_by: req.user.id }
        );

        if (maintenance.damage_id) {
            await connection.execute(
                "UPDATE asset_damages SET status = 'selesai' WHERE id = ?",
                [maintenance.damage_id]
            );
        }

        if (asset) {
            await connection.execute(
                'UPDATE assets SET `condition` = ? WHERE id = ?',
                ['Baik', asset.id]
            );
            await transitionAssetStatus(connection, {
                assetId: asset.id,
                fromStatus: asset.status,
                toStatus: 'tersedia',
                changedBy: req.user.id,
                reason: 'Perbaikan disetujui admin, aset layak digunakan',
                referenceType: 'maintenance',
                referenceId: maintenance.id
            });
        }

        await connection.commit();
        const updated =
            await assetMaintenanceModel.getMaintenanceById(maintenance.id);
        return res.status(200).json({
            success: true,
            message: 'Perbaikan disetujui, aset kembali tersedia',
            data: updated
        });
    } catch (error) {
        await connection.rollback();
        console.error('Approve maintenance error:', error);
        return res.status(500).json({
            success: false,
            message: 'Gagal menyetujui perbaikan'
        });
    } finally {
        connection.release();
    }
}

module.exports = {
    getMaintenances,
    createMaintenance,
    finishMaintenance,
    approveMaintenance
};
