const express = require('express');
const router = express.Router();

const roomController = require('../controllers/room.controller');
const { authenticateToken } = require('../middleware/auth.middleware');
const { authorizeRoles } = require('../middleware/role.middleware');

router.use(authenticateToken);

router.get('/', roomController.getRooms);
router.get('/requests', roomController.getRequests);
router.delete('/requests/all', authorizeRoles('admin'), roomController.clearAllRequests);
router.post('/requests', authorizeRoles('user', 'pemohon'), roomController.createRequest);
router.put('/requests/:id/complete', authorizeRoles('admin'), roomController.completeRequest);
router.put('/requests/:id/:decision', authorizeRoles('admin'), roomController.decideRequest);
router.get('/:id', roomController.getRoomDetail);
router.post('/', authorizeRoles('admin'), roomController.createRoom);
router.put('/:id', authorizeRoles('admin'), roomController.updateRoom);
router.delete('/:id', authorizeRoles('admin'), roomController.deleteRoom);

module.exports = router;
