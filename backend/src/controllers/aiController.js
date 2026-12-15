import mongoose from 'mongoose';
import { asyncHandler } from '../middleware/errorHandler.js';
import { aiAvailable } from '../services/aiService.js';
import * as ai from '../services/aiFeatures.js';

const isId = (id) => typeof id === 'string' && mongoose.Types.ObjectId.isValid(id) && id.length === 24;
const bad = (res, message) => res.status(400).json({ message });

/** { jdId } or { jdText } from the request body, validated. */
const jdRef = (body = {}) => {
  if (body.jdId !== undefined && body.jdId !== null && body.jdId !== '') return isId(body.jdId) ? { jdId: body.jdId } : null;
  return { jdText: body.jdText };
};

// GET /ai/status
export const status = asyncHandler(async (req, res) => res.json({ aiEnabled: aiAvailable() }));

// POST /ai/search { query }
export const search = asyncHandler(async (req, res) => res.json(await ai.smartSearch(req.body?.query, Number(req.body?.limit) || 20)));

// POST /ai/explain-match { candidateId, jdId | jdText }
export const explain = asyncHandler(async (req, res) => {
  const ref = jdRef(req.body);
  if (!isId(req.body?.candidateId)) return bad(res, 'A valid candidateId is required');
  if (!ref) return bad(res, 'Invalid jdId');
  res.json(await ai.explainMatch(req.body.candidateId, ref));
});

// POST /ai/compare { candidateIds: [2-3], jdId | jdText }
export const compare = asyncHandler(async (req, res) => {
  const ids = Array.isArray(req.body?.candidateIds) ? req.body.candidateIds : [];
  const ref = jdRef(req.body);
  if (!ids.every(isId)) return bad(res, 'candidateIds must be valid ids');
  if (!ref) return bad(res, 'Invalid jdId');
  res.json(await ai.compareCandidates(ids, ref));
});

// POST /ai/jd-analysis { jdId | jdText }
export const jdAnalysis = asyncHandler(async (req, res) => {
  const ref = jdRef(req.body);
  if (!ref) return bad(res, 'Invalid jdId');
  res.json(await ai.analyzeJd(ref));
});

// POST /ai/tailor-resume { candidateId, jdId | jdText }
export const tailor = asyncHandler(async (req, res) => {
  const ref = jdRef(req.body);
  if (!isId(req.body?.candidateId)) return bad(res, 'A valid candidateId is required');
  if (!ref) return bad(res, 'Invalid jdId');
  res.json(await ai.tailorResume(req.body.candidateId, ref));
});

// POST /ai/draft-email { instruction, tone, jobTitle }
export const draftEmail = asyncHandler(async (req, res) => res.json(await ai.draftEmail(req.body || {})));

// GET /ai/pipeline-health/:jobId
export const pipelineHealth = asyncHandler(async (req, res) => {
  if (!isId(req.params.jobId)) return bad(res, 'Invalid job ID');
  res.json(await ai.pipelineHealth(req.params.jobId));
});

// POST /ai/pipeline-insight { jobId, candidateId }
export const pipelineInsight = asyncHandler(async (req, res) => {
  if (!isId(req.body?.jobId) || !isId(req.body?.candidateId)) return bad(res, 'A valid jobId and candidateId are required');
  res.json(await ai.pipelineInsight(req.body.jobId, req.body.candidateId));
});
