import express from 'express';
import multer from 'multer';
import * as resumeController from '../controllers/resumeController.js';
import { authenticateToken } from '../middleware/auth.js';

const router = express.Router();

// Accept any field name so frontend can use 'file', 'resume', etc.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024 },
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
