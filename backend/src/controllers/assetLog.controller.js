const assetLogModel = require('../models/assetLog.model');

async function getAssetLogs(req, res) {
    try {
        const logs = await assetLogModel.getAllAssetLogs(req.query);

        return res.status(200).json({
            success: true,
            message: 'Data asset log berhasil diambil',
            data: logs
        });

    } catch (error) {
        console.error('Get asset logs error:', error);

        return res.status(500).json({
            success: false,
            message: 'Gagal mengambil data asset log'
        });
    }
}

async function getAssetLogById(req, res) {
    try {
        const { id } = req.params;

        const log = await assetLogModel.getAssetLogById(id);

        if (!log) {
            return res.status(404).json({
                success: false,
                message: 'Asset log tidak ditemukan'
            });
        }

        return res.status(200).json({
            success: true,
            message: 'Data asset log berhasil diambil',
            data: log
        });

    } catch (error) {
        console.error('Get asset log by id error:', error);

        return res.status(500).json({
            success: false,
            message: 'Gagal mengambil data asset log'
        });
    }
}

async function createAssetLog(req, res) {
    try {
        const logData = req.body;

        if (!logData) {
            return res.status(400).json({
                success: false,
                message: 'Data asset log wajib diisi'
            });
        }

        const log = await assetLogModel.createAssetLog(logData);

        return res.status(201).json({
            success: true,
            message: 'Asset log berhasil ditambahkan',
            data: log
        });

    } catch (error) {
        console.error('Create asset log error:', error);

        return res.status(500).json({
            success: false,
            message: 'Gagal menambahkan asset log'
        });
    }
}

async function markAssetLogHandled(req, res) {
    try {
        const log = await assetLogModel.markHandled(req.params.id);
        if (!log) {
            return res.status(404).json({ success: false, message: 'Log tidak ditemukan' });
        }
        return res.status(200).json({
            success: true,
            message: 'Alarm ditandai sudah ditangani',
            data: log
        });
    } catch (error) {
        console.error('Mark log handled error:', error);
        return res.status(500).json({ success: false, message: 'Gagal menandai alarm' });
    }
}

async function getLogStats(req, res) {
    try {
        const stats = await assetLogModel.getLogStats();
        return res.status(200).json({
            success: true,
            message: 'Statistik log berhasil diambil',
            data: stats
        });
    } catch (error) {
        console.error('Get log stats error:', error);
        return res.status(500).json({ success: false, message: 'Gagal mengambil statistik log' });
    }
}

async function clearViolationLogs(req, res) {
    try {
        const deleted = await assetLogModel.deleteViolationLogs();
        return res.status(200).json({
            success: true,
            message: `${deleted} log pelanggaran berhasil dihapus`,
            data: { deleted }
        });
    } catch (error) {
        console.error('Clear violation logs error:', error);
        return res.status(500).json({ success: false, message: 'Gagal menghapus log pelanggaran' });
    }
}

async function clearAllLogs(req, res) {
    try {
        const deleted = await assetLogModel.deleteAllLogs();
        return res.status(200).json({
            success: true,
            message: `${deleted} log kejadian berhasil dihapus`,
            data: { deleted }
        });
    } catch (error) {
        console.error('Clear all logs error:', error);
        return res.status(500).json({ success: false, message: 'Gagal menghapus semua log' });
    }
}

module.exports = {
    getAssetLogs,
    getAssetLogById,
    createAssetLog,
    markAssetLogHandled,
    getLogStats,
    clearViolationLogs,
    clearAllLogs
};