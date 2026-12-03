const express = require('express');
const router = express.Router();
const { scan, startScanSession, getLatestScan } = require('../controllers/rfid.controller');
const { authenticateToken } = require('../middleware/auth.middleware');
const { authorizeRoles } = require('../middleware/role.middleware');

// Scan dari reader (publik, otentikasi via X-Device-Key).
router.post('/scan', scan);

// Pendaftaran kartu — hanya admin (yang menambah aset).
router.use(authenticateToken);
router.post('/scan-session', authorizeRoles('admin'), startScanSession);
router.get('/latest-scan', authorizeRoles('admin'), getLatestScan);

module.exports = router;
