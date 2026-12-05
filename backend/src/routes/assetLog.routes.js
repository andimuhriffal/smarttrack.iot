const express = require('express');
const router = express.Router();

const assetLogController = require('../controllers/assetLog.controller');
const { authenticateToken } = require('../middleware/auth.middleware');
const { authorizeRoles } = require('../middleware/role.middleware');

router.use(authenticateToken);

router.get('/', assetLogController.getAssetLogs);
router.get('/stats', assetLogController.getLogStats);
router.get('/:id', assetLogController.getAssetLogById);
router.post('/', assetLogController.createAssetLog);
router.put('/:id/handle', assetLogController.markAssetLogHandled);
router.delete('/violations', authorizeRoles('admin'), assetLogController.clearViolationLogs);
router.delete('/all', authorizeRoles('admin'), assetLogController.clearAllLogs);

module.exports = router;