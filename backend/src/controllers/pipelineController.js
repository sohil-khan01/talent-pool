import mongoose from 'mongoose';
import { HiringPipeline } from '../models/HiringPipeline.js';
import { Candidate } from '../models/Candidate.js';
import { JobDescription } from '../models/JobDescription.js';
import { asyncHandler } from '../middleware/errorHandler.js';

const STAGES = ['applied', 'screening', 'online_test', 'interview', 'selected', 'rejected'];
const isId = (id) => !!id && id !== 'undefined' && id !== 'null' && mongoose.Types.ObjectId.isValid(id);
const bad = (res, message) => res.status(400).json({ message });

// POST /candidate/map-candidates-to-jd  { jobId, candidateIds[] }
// Adds the candidates to the job's pipeline in "applied". Candidates that are already in it keep their stage.
export const mapCandidatesToJD = asyncHandler(async (req, res) => {
  const { jobId, candidateIds } = req.body || {};
  if (!isId(jobId)) return bad(res, 'A valid jobId is required');
  const ids = [...new Set((Array.isArray(candidateIds) ? candidateIds : []).filter(isId).map(String))];
  if (!ids.length) return bad(res, 'candidateIds must contain at least one valid candidate id');
  if (!(await JobDescription.exists({ _id: jobId }))) return res.status(404).json({ message: 'Job description not found' });

  const existing = await Candidate.find({ _id: { $in: ids } }).select('_id').lean();
  const results = [];
  for (const { _id: candidateId } of existing) {
    results.push(await HiringPipeline.findOneAndUpdate(
      { jobId, candidateId },
      { $setOnInsert: { jobId, candidateId, stage: 'applied', movedAt: new Date() } },
      { upsert: true, new: true },
    ));
  }
  res.json({ message: `${results.length} candidates mapped`, data: results });
});

// PATCH /candidate/update-stage?jobId=&candidateId=&stage=   (stage in any letter case, e.g. ONLINE_TEST)
export const updateStage = asyncHandler(async (req, res) => {
  const { jobId, candidateId } = req.query;
  const stage = String(req.query.stage || '').toLowerCase();
  if (!isId(jobId) || !isId(candidateId)) return bad(res, 'A valid jobId and candidateId are required');
  if (!STAGES.includes(stage)) return bad(res, `stage must be one of: ${STAGES.join(', ')}`);
  const entry = await HiringPipeline.findOneAndUpdate(
    { jobId, candidateId },
    { stage, movedAt: new Date() },
    { new: true },
  );
  if (!entry) return res.status(404).json({ message: 'Pipeline entry not found' });
  res.json(entry);
});

// GET /candidate/pipeline/:jobId  ->  { applied: [cards], screening: [...], ... }
export const getPipelineByJob = asyncHandler(async (req, res) => {
  if (!isId(req.params.jobId)) return bad(res, 'Invalid job ID');
  const entries = await HiringPipeline.find({ jobId: req.params.jobId }).lean();
  const people = await Candidate.find({ _id: { $in: entries.map((e) => e.candidateId) } }).lean();
  const byId = new Map(people.map((c) => [String(c._id), c]));
  const pipeline = Object.fromEntries(STAGES.map((s) => [s, []]));
  for (const entry of entries) {
    const c = byId.get(String(entry.candidateId));
    if (!c || !pipeline[entry.stage]) continue;
    pipeline[entry.stage].push({
      _id: entry._id,
      _backendId: String(c._id),
      id: String(c._id),
      name: c.name,
      email: c.email,
      phone: c.phone,
      role: c.title || c.degree || 'Candidate',
      location: c.location || '',
      exp: parseFloat(c.totalExperience) || 0,
      skills: c.skills || [],
      tags: (c.skills || []).slice(0, 3),
      score: entry.score || 0,
      stage: entry.stage,
      movedAt: entry.movedAt,
    });
  }
  res.json(pipeline);
});
