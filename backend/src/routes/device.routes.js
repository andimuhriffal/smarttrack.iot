const express = require('express');
const router = express.Router();

const deviceController = require('../controllers/device.controller');
const { authenticateToken } = require('../middleware/auth.middleware');
const { authorizeRoles } = require('../middleware/role.middleware');
const { heartbeat, deviceEvent } = require('../controllers/rfid.controller');

router.post('/heartbeat', heartbeat);
router.post('/events', deviceEvent);

router.use(authenticateToken);

router.get('/', authorizeRoles('admin'), deviceController.getDevices);
router.get('/:id', authorizeRoles('admin'), deviceController.getDeviceById);
router.post('/', authorizeRoles('admin'), deviceController.createDevice);
router.put('/:id', authorizeRoles('admin'), deviceController.updateDevice);
router.delete('/:id', authorizeRoles('admin'), deviceController.deleteDevice);

module.exports = router;