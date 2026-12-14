import {Router} from 'express';
import * as settingsController from '../controllers/settingsController.js';
import { authenticateToken } from '../middleware/auth.js';

const router = Router();
router.use(authenticateToken);

router.get('/:userId',          settingsController.getUserSettings);
router.post('/save',            settingsController.saveSettings);
router.post('/change-password', settingsController.changePassword);

export default router;
