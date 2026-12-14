import { CandidateService } from '../services/candidateService.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import mongoose from 'mongoose';

/** Returns true only for a valid 24-hex MongoDB ObjectId */
const isValidId = (id) =>
  id &&
  id !== 'undefined' &&
  id !== 'null' &&
  mongoose.Types.ObjectId.isValid(id);

const badId = (res, label = 'ID') =>
  res.status(400).json({ message: `Invalid ${label}` });

// ── GET /api/candidate/all ────────────────────────────────────────────────────
export const getAll = asyncHandler(async (req, res) => {
  const { page = 0, size = 5, sortBy = 'createdAt', sortDir = 'desc', search = '' } = req.query;
  const result = await CandidateService.getAll(parseInt(page), parseInt(size), sortBy, sortDir, search);
  res.json(result);
});

// ── GET /api/candidate/stats ──────────────────────────────────────────────────
export const getStats = asyncHandler(async (req, res) => {
  res.json(await CandidateService.getStats());
});

// ── GET /api/candidate/recent/:limit ─────────────────────────────────────────
export const getRecent = asyncHandler(async (req, res) => {
  res.json(await CandidateService.getRecent(parseInt(req.params.limit) || 3));
});

// ── GET /api/candidate/profile/:id ───────────────────────────────────────────
export const getProfile = asyncHandler(async (req, res) => {
  if (!isValidId(req.params.id)) return badId(res, 'candidate ID');
  res.json(await CandidateService.getProfile(req.params.id));
});

// ── GET /api/candidate/:id ────────────────────────────────────────────────────
export const getById = asyncHandler(async (req, res) => {
  if (!isValidId(req.params.id)) return badId(res, 'candidate ID');
  res.json(await CandidateService.getById(req.params.id));
});

// ── POST /api/candidate/manual ────────────────────────────────────────────────
export const createManual = asyncHandler(async (req, res) => {
  res.status(201).json(await CandidateService.createManual(req.body));
});

// ── PUT /api/candidate/:id ────────────────────────────────────────────────────
export const update = asyncHandler(async (req, res) => {
  if (!isValidId(req.params.id)) return badId(res, 'candidate ID');
  res.json(await CandidateService.update(req.params.id, req.body));
});

// ── DELETE /api/candidate/:id ─────────────────────────────────────────────────
export const deleteCandidate = asyncHandler(async (req, res) => {
  if (!isValidId(req.params.id)) return badId(res, 'candidate ID');
  res.json(await CandidateService.delete(req.params.id));
});

// ── POST /api/candidate/by-jd-text ───────────────────────────────────────────
export const searchByJdText = asyncHandler(async (req, res) => {
  const { jd } = req.body;
  if (!jd) return res.status(400).json({ message: 'jd text is required' });
  res.json(await CandidateService.searchByJdText(jd));
});

// ── POST /api/candidate/by-jd-text/filtered ──────────────────────────────────
export const searchByJdTextFiltered = asyncHandler(async (req, res) => {
  const { jd, minScore = 0, topN = 10, experienceMatch = null } = req.body;
  if (!jd) return res.status(400).json({ message: 'jd text is required' });
  res.json(await CandidateService.searchByJdText(jd, {
    minScore: Number(minScore) || 0,
    topN: Math.min(200, Math.max(1, Number(topN) || 10)),
    experienceMatch: ['strong', 'partial', 'weak'].includes(experienceMatch) ? experienceMatch : null,
  }));
});

// ── POST /api/candidate/by-jd-id/:jdId ───────────────────────────────────────
export const searchByJdId = asyncHandler(async (req, res) => {
  if (!isValidId(req.params.jdId)) return badId(res, 'JD ID');
  res.json(await CandidateService.searchByJdId(req.params.jdId));
});

// ── POST /api/candidate/score-candidate/:id ───────────────────────────────────
// POST /api/candidate/:id/analysis  { jdId }
export const analyzeCandidate = asyncHandler(async (req, res) => {
  if (!isValidId(req.params.id)) return badId(res, 'candidate ID');
  if (!isValidId(req.body?.jdId)) return badId(res, 'job description ID');
  res.json(await CandidateService.analyzeForJd(req.params.id, req.body.jdId));
});

export const scoreCandidate = asyncHandler(async (req, res) => {
  if (!isValidId(req.params.id)) return badId(res, 'candidate ID');
  const { jd } = req.body;
  if (!jd) return res.status(400).json({ message: 'jd text is required' });
  res.json(await CandidateService.scoreCandidate(req.params.id, jd));
});

// ── POST /api/resumes/upload (legacy route via candidateController) ───────────
export const uploadResume = asyncHandler(async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No file provided' });
  const candidateId = isValidId(req.body.candidateId) ? req.body.candidateId : null;
  const result = await CandidateService.uploadResume(candidateId, req.file, req.body);
  res.json(result);
});

// ── GET /api/resumes/:candidateId (legacy) ────────────────────────────────────
export const getResume = asyncHandler(async (req, res) => {
  if (!isValidId(req.params.candidateId)) return badId(res, 'candidate ID');
  const candidate = await CandidateService.getResume(req.params.candidateId);
  res.set('Content-Type', candidate.resumeFileType || 'application/pdf');
  res.set('Content-Disposition', `attachment; filename="${candidate.resumeFileName || 'resume.pdf'}"`);
  res.send(candidate.resume);
});
