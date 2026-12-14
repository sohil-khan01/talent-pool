import {Router} from 'express';
import * as authController from '../controllers/authController.js';
import { authenticateToken } from '../middleware/auth.js';

const router = Router();

router.post('/login',                        authController.login);
router.post('/logout',                       authController.logout);
router.get('/debug/authorities',  authenticateToken, authController.debugAuthorities);
router.put('/deactivate/:username', authenticateToken, authController.deactivate);

export default router;
