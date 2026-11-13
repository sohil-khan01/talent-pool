const express = require('express');
const router = express.Router();
const UserController = require('../controllers/user.controller');
const { authenticateToken, authorize } = require('../middleware/auth.middleware');

// Protected routes - require authentication
router.use(authenticateToken);

// Admin only routes
router.get('/all', authorize('ADMIN', 'MANAGER'), UserController.getAllUsers);
router.post('/', authorize('ADMIN'), UserController.createUser);

// Any authenticated user
router.get('/profile/me', UserController.getCurrentUser);
router.get('/:id', UserController.getUserById);
router.put('/:id', UserController.updateUser);
router.delete('/:id', authorize('ADMIN'), UserController.deleteUser);

module.exports = router;
