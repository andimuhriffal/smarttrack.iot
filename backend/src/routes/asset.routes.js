const express = require('express');
const router = express.Router();

const assetController = require('../controllers/asset.controller');
const { authenticateToken } = require('../middleware/auth.middleware');
const { authorizeRoles } = require('../middleware/role.middleware');

router.use(authenticateToken);
router.get('/', assetController.getAssets);
router.get('/:id/history', authorizeRoles('admin'), assetController.getAssetHistory);
router.get('/:id', assetController.getAssetById);
router.post('/', authorizeRoles('admin'), assetController.createAsset);
router.post('/:id/rfid', authorizeRoles('admin'), assetController.linkRfid);
router.put('/:id', authorizeRoles('admin'), assetController.updateAsset);
router.delete('/:id', authorizeRoles('admin'), assetController.deleteAsset);

module.exports = router;