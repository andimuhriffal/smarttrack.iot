const express = require('express');
const router = express.Router();

const assetLogController = require('../controllers/assetLog.controller');

router.get('/', assetLogController.getAssetLogs);
router.get('/:id', assetLogController.getAssetLogById);
router.post('/', assetLogController.createAssetLog);

module.exports = router;