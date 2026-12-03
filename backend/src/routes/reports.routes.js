const express = require('express');
const router = express.Router();
const { authenticateToken } = require('../middleware/auth.middleware');
const { authorizeRoles } = require('../middleware/role.middleware');
const assetLogModel = require('../models/assetLog.model');

router.use(authenticateToken, authorizeRoles('admin'));

router.get('/violations', async (req, res) => {
    try {
        const logs = await assetLogModel.getAllAssetLogs({
            ...req.query,
            result: undefined
        });
        const violations = logs.filter((log) => {
            const isViolation =
                log.result === 'ditolak' || log.result === 'tidak dikenal';
            const matchesResult = !req.query.result || log.result === req.query.result;
            return isViolation && matchesResult;
        });
        return res.status(200).json({ success: true, data: violations });
    } catch (error) {
        console.error('Reports violations error:', error);
        return res.status(500).json({ success: false, message: 'Gagal mengambil laporan pelanggaran' });
    }
});

module.exports = router;
