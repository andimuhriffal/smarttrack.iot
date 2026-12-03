const express = require('express');
const router = express.Router();

const assetLogController = require('../controllers/assetLog.controller');
const { authenticateToken } = require('../middleware/auth.middleware');

router.use(authenticateToken);

router.get('/', assetLogController.getAssetLogs);
router.get('/:id', assetLogController.getAssetLogById);
router.post('/', assetLogController.createAssetLog);
router.put('/:id/handle', assetLogController.markAssetLogHandled);

module.exports = router;