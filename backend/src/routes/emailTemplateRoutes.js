import {Router} from 'express';
import * as ctrl from '../controllers/emailTemplateController.js';
import { authenticateToken } from '../middleware/auth.js';

const router = Router();
router.use(authenticateToken);

router.get('/all',         ctrl.getAll);
router.post('/create',     ctrl.create);
router.post('/send-bulk',  ctrl.sendBulk);
router.put('/:id',         ctrl.update);
router.delete('/:id',      ctrl.deleteTemplate);

export default router;
