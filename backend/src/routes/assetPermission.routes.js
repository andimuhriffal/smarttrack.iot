const express = require('express');
const router = express.Router();

const assetPermissionController =
    require('../controllers/assetPermission.controller');
const { authenticateToken } = require('../middleware/auth.middleware');
const { authorizeRoles } = require('../middleware/role.middleware');

router.use(authenticateToken);

router.get('/', assetPermissionController.getAssetPermissions);
router.delete('/all', authorizeRoles('admin'), assetPermissionController.clearAllPermissions);
router.get('/:id', assetPermissionController.getAssetPermissionById);
router.post('/', assetPermissionController.createAssetPermission);
router.put('/:id/approve', authorizeRoles('admin'), assetPermissionController.approveAssetPermission);
router.put('/:id/reject', authorizeRoles('admin'), assetPermissionController.rejectAssetPermission);
router.post('/:id/return', authorizeRoles('admin'), assetPermissionController.returnAsset);
router.post('/:id/cancel', assetPermissionController.cancelPermission);
router.put('/:id/verify-return', authorizeRoles('admin'), assetPermissionController.verifyReturn);
router.put('/:id', authorizeRoles('admin'), assetPermissionController.updateAssetPermission);
router.delete('/:id', authorizeRoles('admin'), assetPermissionController.deleteAssetPermission);

module.exports = router;