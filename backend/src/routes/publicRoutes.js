import {Router} from 'express';
import multer from 'multer';
import * as pub from '../controllers/publicController.js';
import { authenticateCandidate } from '../middleware/auth.js';
import { rateLimit } from '../middleware/rateLimit.js';
import { PHOTO_UPLOAD_MAX_BYTES } from '../utils/uploadRules.js';

const router = Router();
const photo = multer({ storage: multer.memoryStorage(), limits: { fileSize: PHOTO_UPLOAD_MAX_BYTES, files: 1 } }).any();

// Registration and sign-in are open to anyone, so they are rate limited per IP
router.post('/fresher-registration', rateLimit({ max: 10 }), pub.fresherRegistration);
router.post('/test/login', rateLimit({ max: 20 }), pub.portalLogin);

// Everything else needs the candidate token returned by /test/login
router.use('/test', authenticateCandidate);
router.get('/test/questions', pub.portalQuestions);
router.post('/test/start', pub.portalStart);
router.post('/test/submit', pub.portalSubmit);
router.get('/test/profile-image', pub.portalPhotoStatus);
router.post('/test/profile-image', photo, pub.portalPhotoUpload);

export default router;
