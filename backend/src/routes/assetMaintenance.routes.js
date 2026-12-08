const express = require('express');
const router = express.Router();

const assetMaintenanceController =
    require('../controllers/assetMaintenance.controller');
const { authenticateToken } = require('../middleware/auth.middleware');
const { authorizeRoles } = require('../middleware/role.middleware');

// Manajemen perbaikan khusus admin.
router.use(authenticateToken);
router.use(authorizeRoles('admin'));

router.get('/', assetMaintenanceController.getMaintenances);
router.post('/', assetMaintenanceController.createMaintenance);
router.put('/:id/finish', assetMaintenanceController.finishMaintenance);
router.put('/:id/approve', assetMaintenanceController.approveMaintenance);

module.exports = router;
