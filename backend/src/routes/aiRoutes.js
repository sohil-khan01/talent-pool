import {Router} from 'express';
import * as c from '../controllers/aiController.js';
import { authenticateToken } from '../middleware/auth.js';
import { rateLimit } from '../middleware/rateLimit.js';

const router = Router();
router.use(authenticateToken);
// The AI features spend tokens, so each IP is limited
router.use(rateLimit({ windowMs: 60_000, max: 40, message: 'You are using the AI features very quickly. Please wait a moment.' }));

router.get('/status', c.status);
router.post('/search', c.search);
router.post('/explain-match', c.explain);
router.post('/compare', c.compare);
router.post('/jd-analysis', c.jdAnalysis);
router.post('/tailor-resume', c.tailor);
router.post('/draft-email', c.draftEmail);
router.get('/pipeline-health/:jobId', c.pipelineHealth);
router.post('/pipeline-insight', c.pipelineInsight);

export default router;
