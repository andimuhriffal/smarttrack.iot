const assetDamageModel = require('../models/assetDamage.model');
const { pool } = require('../config/database');
const { transitionAssetStatus } = require('../utils/assetStatus');

// Riwayat kerusakan: khusus admin. Sistem mencatat peminjam yang
// terkait peminjaman; tanggung jawab ditetapkan dari hasil
// pemeriksaan admin, bukan otomatis dari peminjam terakhir.
async function getDamages(req, res) {
    try {
        const damages = await assetDamageModel.getAllDamages();
        return res.status(200).json({
            success: true,
            message: 'Riwayat kerusakan berhasil diambil',
            data: damages
        });
    } catch (error) {
        console.error('Get damages error:', error);
        return res.status(500).json({
            success: false,
            message: 'Gagal mengambil riwayat kerusakan'
        });
    }
}

async function getDamageById(req, res) {
    try {
        const damage = await assetDamageModel.getDamageById(req.params.id);
        if (!damage) {
            return res.status(404).json({
                success: false,
                message: 'Data kerusakan tidak ditemukan'
            });
        }
        return res.status(200).json({
            success: true,
            message: 'Data kerusakan berhasil diambil',
            data: damage
        });
    } catch (error) {
        console.error('Get damage by id error:', error);
        return res.status(500).json({
            success: false,
            message: 'Gagal mengambil data kerusakan'
        });
    }
}

// Pemeriksaan kerusakan: admin memilih tindak lanjut.
// - perbaikan  : aset rusak -> Perbaikan (sedang diPerbaikan)
// - ganti_unit : unit diganti baru, aset kembali tersedia dengan
//                kondisi tercatat sebagai unit pengganti, riwayat
//                kerusakan ditutup.
async function inspectDamage(req, res) {
    const decision = String(req.body?.decision || '').trim();
    const note = String(req.body?.note || '').trim();
    const inspectionResult =
        String(req.body?.inspection_result || '').trim();

    if (decision && !['perbaikan', 'ganti_unit'].includes(decision)) {
        return res.status(400).json({
            success: false,
            message: 'Pilihan pemeriksaan harus perbaikan atau ganti unit'
        });
    }
    if (!decision && !inspectionResult) {
        return res.status(400).json({
            success: false,
            message: 'Hasil pemeriksaan wajib diisi'
        });
    }

    const connection = await pool.getConnection();
    try {
        await connection.beginTransaction();

        const [damageRows] = await connection.execute(
            'SELECT * FROM asset_damages WHERE id = ? FOR UPDATE',
            [req.params.id]
        );
        const damage = damageRows[0];
        if (!damage) {
            await connection.rollback();
            return res.status(404).json({
                success: false,
                message: 'Data kerusakan tidak ditemukan'
            });
        }

        const resultText = decision
            ? (decision === 'perbaikan' ? 'Perbaikan' : 'Ganti Unit') +
              (note ? ` — ${note}` : '')
            : inspectionResult;

        await connection.execute(
            `UPDATE asset_damages
             SET inspection_result = ?, inspected_by = ?, inspected_at = NOW(),
                 status = ?
             WHERE id = ?`,
            [
                resultText,
                req.user.id,
                decision === 'ganti_unit' || damage.status === 'selesai'
                    ? 'selesai'
                    : 'terverifikasi',
                damage.id
            ]
        );

        if (decision) {
            const [assetRows] = await connection.execute(
                'SELECT * FROM assets WHERE id = ? FOR UPDATE',
                [damage.asset_id]
            );
            const asset = assetRows[0];
            if (asset) {
                if (decision === 'perbaikan' && asset.status === 'rusak') {
                    await transitionAssetStatus(connection, {
                        assetId: asset.id,
                        fromStatus: asset.status,
                        toStatus: 'perbaiki',
                        changedBy: req.user.id,
                        reason: 'Hasil pemeriksaan: perbaikan',
                        referenceType: 'damage',
                        referenceId: damage.id
                    });
                } else if (
                    decision === 'ganti_unit' &&
                    ['rusak', 'perbaiki', 'menunggu_verifikasi'].includes(asset.status)
                ) {
                    await connection.execute(
                        'UPDATE assets SET `condition` = ? WHERE id = ?',
                        ['Unit baru (pengganti)', asset.id]
                    );
                    await transitionAssetStatus(connection, {
                        assetId: asset.id,
                        fromStatus: asset.status,
                        toStatus: 'tersedia',
                        changedBy: req.user.id,
                        reason: 'Hasil pemeriksaan: ganti unit',
                        referenceType: 'damage',
                        referenceId: damage.id
                    });
                }
            }
        }

        await connection.commit();
        const updated = await assetDamageModel.getDamageById(damage.id);
        return res.status(200).json({
            success: true,
            message: 'Hasil pemeriksaan tercatat',
            data: updated
        });
    } catch (error) {
        await connection.rollback();
        console.error('Inspect damage error:', error);
        return res.status(500).json({
            success: false,
            message: 'Gagal mencatat hasil pemeriksaan'
        });
    } finally {
        connection.release();
    }
}

// Perbaikan selesai: aset rusak/perbaiki -> tersedia, riwayat
// kerusakan ditutup. Satu transaksi supaya status dan riwayat
// selalu konsisten.
async function repairDone(req, res) {
    const connection = await pool.getConnection();
    try {
        await connection.beginTransaction();

        const [damageRows] = await connection.execute(
            'SELECT * FROM asset_damages WHERE id = ? FOR UPDATE',
            [req.params.id]
        );
        const damage = damageRows[0];
        if (!damage) {
            await connection.rollback();
            return res.status(404).json({
                success: false,
                message: 'Data kerusakan tidak ditemukan'
            });
        }

        const [assetRows] = await connection.execute(
            'SELECT * FROM assets WHERE id = ? FOR UPDATE',
            [damage.asset_id]
        );
        const asset = assetRows[0];
        if (!asset) {
            await connection.rollback();
            return res.status(404).json({
                success: false,
                message: 'Aset tidak ditemukan'
            });
        }
        if (!['rusak', 'perbaiki', 'menunggu_verifikasi'].includes(asset.status)) {
            await connection.rollback();
            return res.status(409).json({
                success: false,
                message: `Aset sedang ${asset.status.replace(/_/g, ' ')}, tidak dalam perbaikan`
            });
        }

        await connection.execute(
            'UPDATE assets SET `condition` = ? WHERE id = ?',
            ['Baik', asset.id]
        );
        await transitionAssetStatus(connection, {
            assetId: asset.id,
            fromStatus: asset.status,
            toStatus: 'tersedia',
            changedBy: req.user.id,
            reason: 'Perbaikan selesai',
            referenceType: 'damage',
            referenceId: damage.id
        });
        await connection.execute(
            "UPDATE asset_damages SET status = 'selesai' WHERE id = ?",
            [damage.id]
        );

        await connection.commit();
        const updated = await assetDamageModel.getDamageById(damage.id);
        return res.status(200).json({
            success: true,
            message: 'Perbaikan selesai, aset kembali tersedia',
            data: updated
        });
    } catch (error) {
        await connection.rollback();
        console.error('Repair done error:', error);
        return res.status(500).json({
            success: false,
            message: 'Gagal menyelesaikan perbaikan'
        });
    } finally {
        connection.release();
    }
}


async function clearAllDamages(req, res) {
    try {
        const [result] = await pool.execute('DELETE FROM asset_damages');
        return res.status(200).json({
            success: true,
            message: 'Riwayat kerusakan berhasil dibersihkan',
            data: { deleted: result.affectedRows }
        });
    } catch (error) {
        console.error('Clear damages error:', error);
        return res.status(500).json({ success: false, message: 'Gagal membersihkan riwayat kerusakan' });
    }
}

module.exports = {
    getDamages,
    getDamageById,
    inspectDamage,
    repairDone,
    clearAllDamages
};
