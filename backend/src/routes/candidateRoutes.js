import {Router} from 'express';
import * as candidateController from '../controllers/candidateController.js';
import * as pipelineController from '../controllers/pipelineController.js';
import { authenticateToken } from '../middleware/auth.js';

const router = Router();
router.use(authenticateToken);

// ── Specific routes FIRST (before /:id) ──────────────────────────────────────
router.get('/stats',                   candidateController.getStats);
router.get('/recent/:limit',           candidateController.getRecent);
router.get('/all',                     candidateController.getAll);
router.get('/profile/:id',             candidateController.getProfile);

// Search & AI matching
router.post('/by-jd-text',             candidateController.searchByJdText);
router.post('/by-jd-text/filtered',    candidateController.searchByJdTextFiltered);
router.post('/by-jd-id/:jdId',         candidateController.searchByJdId);
router.post('/score-candidate/:id',    candidateController.scoreCandidate);
router.post('/:id/analysis',           candidateController.analyzeCandidate);

// Pipeline
router.post('/map-candidates-to-jd',   pipelineController.mapCandidatesToJD);
router.patch('/update-stage',          pipelineController.updateStage);
router.get('/pipeline/:jobId',         pipelineController.getPipelineByJob);

// Create
router.post('/manual',                 candidateController.createManual);

// ── Generic /:id LAST ─────────────────────────────────────────────────────────
router.get('/:id',                     candidateController.getById);
router.put('/:id',                     candidateController.update);
router.delete('/:id',                  candidateController.deleteCandidate);

export default router;
