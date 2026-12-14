import {Router} from 'express';
import * as memberController from '../controllers/memberController.js';
import { authenticateToken } from '../middleware/auth.js';

const router = Router();
router.use(authenticateToken);

router.get('/all/:adminId',               memberController.getAll);
router.get('/all/:adminId/paged',         memberController.getAllPaged);
router.get('/:id',                        memberController.getById);
router.post('/add',                       memberController.add);
router.put('/update/:id',                 memberController.update);
router.delete('/delete/:id',              memberController.softDelete);
router.post('/change-password',           memberController.changePassword);

export default router;
