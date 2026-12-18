import {Router} from 'express';
import multer from 'multer';
import * as resumeController from '../controllers/resumeController.js';
import { authenticateToken } from '../middleware/auth.js';
import { PHOTO_UPLOAD_MAX_BYTES } from '../utils/uploadRules.js';

const router = Router();

// Accept any field name so frontend can use 'file', 'resume', etc.
// The per-file cap here is the raw photo limit (photos are compressed afterwards); the
// controller then enforces the real limits: resume ≤ 70 KB, stored photo ≤ 50 KB.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: PHOTO_UPLOAD_MAX_BYTES, files: 2, fields: 30 },
}).any();

router.use(authenticateToken);

router.post('/upload',               upload, resumeController.upload);
router.post('/new/upload',           upload, resumeController.uploadNew);
router.post('/upload/data',          upload, resumeController.uploadData);
router.post('/upload-profile-image', upload, resumeController.uploadProfileImage);
router.post('/send-email',          resumeController.sendResumeEmail);
router.get('/download/:candidateId',       resumeController.download);
router.get('/profile-image/:candidateId',  resumeController.getProfileImage);

export default router;
