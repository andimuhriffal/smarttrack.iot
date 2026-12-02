const express = require('express');
const router = express.Router();

const assetPermissionController =
    require('../controllers/assetPermission.controller');

router.get('/', assetPermissionController.getAssetPermissions);
router.get('/:id', assetPermissionController.getAssetPermissionById);
router.post('/', assetPermissionController.createAssetPermission);
router.put('/:id', assetPermissionController.updateAssetPermission);
router.delete('/:id', assetPermissionController.deleteAssetPermission);

module.exports = router;