const express = require('express');
const router = express.Router();
const AuthController = require('../controllers/auth.controller');
const { authenticateToken } = require('../middleware/auth.middleware');

// Public routes
router.post('/signup', AuthController.signup);
router.post('/login', AuthController.login);
router.post('/logout', AuthController.logout);

// Protected routes
router.put('/deactivate/:username', authenticateToken, AuthController.deactivateUser);
router.get('/verify', authenticateToken, AuthController.verifyToken);
router.get('/debug/authorities', authenticateToken, AuthController.debugAuthorities);

module.exports = router;
