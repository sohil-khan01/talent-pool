import express, { Router } from 'express';
import multer from 'multer';
import * as jdController from '../controllers/jdController.js';
import { authenticateToken } from '../middleware/auth.js';

const router = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 20 * 1024 * 1024 } });

router.use(authenticateToken);

router.post('/optimize',   upload.single('file'), jdController.optimize);
router.get('/all',         jdController.getAll);
router.get('/all/paged',   jdController.getAllPaged);
router.get('/:id',         jdController.getById);
router.put('/:id',         express.text({ type: '*/*' }), jdController.update);
router.delete('/:id',      jdController.deleteJd);

export default router;
