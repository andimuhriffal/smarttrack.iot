const express = require('express');
const router = express.Router();

const assetDamageController =
    require('../controllers/assetDamage.controller');
const { authenticateToken } = require('../middleware/auth.middleware');
const { authorizeRoles } = require('../middleware/role.middleware');

// Riwayat kerusakan khusus admin.
router.use(authenticateToken);
router.use(authorizeRoles('admin'));

router.get('/', assetDamageController.getDamages);
router.delete('/all', assetDamageController.clearAllDamages);
router.get('/:id', assetDamageController.getDamageById);
router.put('/:id/inspect', assetDamageController.inspectDamage);
router.put('/:id/repair-done', assetDamageController.repairDone);

module.exports = router;
