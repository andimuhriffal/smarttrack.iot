const express = require('express');
const router = express.Router();

const assetPermissionController =
    require('../controllers/assetPermission.controller');
const { authenticateToken } = require('../middleware/auth.middleware');
const { authorizeRoles } = require('../middleware/role.middleware');

router.use(authenticateToken);

router.get('/', assetPermissionController.getAssetPermissions);
router.get('/:id', assetPermissionController.getAssetPermissionById);
router.post('/', assetPermissionController.createAssetPermission);
router.put('/:id/approve', authorizeRoles('admin'), assetPermissionController.approveAssetPermission);
router.put('/:id/reject', authorizeRoles('admin'), assetPermissionController.rejectAssetPermission);
router.put('/:id', assetPermissionController.updateAssetPermission);
router.delete('/:id', assetPermissionController.deleteAssetPermission);

module.exports = router;