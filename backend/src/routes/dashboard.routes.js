const express = require('express');
const router = express.Router();
const { authenticateToken } = require('../middleware/auth.middleware');
const { getDashboardSummary } = require('../controllers/dashboard.controller');

router.use(authenticateToken);
router.get('/summary', getDashboardSummary);

module.exports = router;
