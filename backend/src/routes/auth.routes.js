const express = require('express');

const {
    register,
    login,
    getCurrentUser
} = require('../controllers/auth.controller');
const { authenticateToken } = require('../middleware/auth.middleware');

const router = express.Router();

router.post('/register', register);
router.post('/login', login);
router.get('/me', authenticateToken, getCurrentUser);
router.post('/logout', authenticateToken, (req, res) => {
    res.status(200).json({
        success: true,
        message: 'Logout berhasil'
    });
});

module.exports = router;