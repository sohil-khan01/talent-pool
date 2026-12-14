import mongoose from 'mongoose';
import { JobDescription } from '../models/JobDescription.js';
import { HiringPipeline } from '../models/HiringPipeline.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { extractResumeText } from '../services/resumeTextExtractor.js';
import { readJobDescription } from '../services/jdService.js';

const isValidId = (id) => !!id && id !== 'undefined' && id !== 'null' && mongoose.Types.ObjectId.isValid(id);
const badId = (res) => res.status(400).json({ message: 'Invalid job description ID' });

// POST /jd/optimize   multipart: message (text) and/or file (PDF, DOCX or TXT)
export const optimize = asyncHandler(async (req, res) => {
  let rawJd = String(req.body?.message || '').trim();
  if (!rawJd && req.file) {
    try {
      rawJd = (await extractResumeText(req.file.buffer)).trim();
    } catch (err) {
      return res.status(400).json({ message: `Could not read this file: ${err.message}` });
    }
  }
  if (!rawJd) return res.status(400).json({ message: 'JD text or file is required' });

  const jd = await readJobDescription(rawJd);
  const saved = await JobDescription.create({
    title: jd.title,
    originalDescription: rawJd,
    optimizedDescription: jd.optimizedDescription,
    skills: jd.skills,
    experience: jd.experience,
    status: 'SUCCESS',
    createdBy: mongoose.Types.ObjectId.isValid(req.user?.id) ? req.user.id : undefined,
  });
  res.status(201).json(saved);
});
// GET /jd/all
export const getAll = asyncHandler(async (req, res) => {
  const jds = await JobDescription.find().sort({ createdAt: -1 });
  res.json(jds);
});

// GET /jd/all/paged
export const getAllPaged = asyncHandler(async (req, res) => {
  const { page = 0, size = 5, search = '' } = req.query;
  const skip = parseInt(page) * parseInt(size);
  const query = search
    ? { $or: [{ title: new RegExp(search, 'i') }, { skills: new RegExp(search, 'i') }] }
    : {};

  const total = await JobDescription.countDocuments(query);
  const jds = await JobDescription.find(query).sort({ createdAt: -1 }).skip(skip).limit(parseInt(size));

  res.json({ content: jds, totalElements: total, totalPages: Math.ceil(total / parseInt(size)), currentPage: parseInt(page) });
});

// GET /jd/:id
export const getById = asyncHandler(async (req, res) => {
  if (!isValidId(req.params.id)) return badId(res);
  const jd = await JobDescription.findById(req.params.id);
  if (!jd) return res.status(404).json({ message: 'JD not found' });
  res.json(jd);
});

// PUT /jd/:id
export const update = asyncHandler(async (req, res) => {
  if (!isValidId(req.params.id)) return badId(res);
  const content = typeof req.body === 'string' ? req.body : req.body?.content || JSON.stringify(req.body);
  const jd = await JobDescription.findByIdAndUpdate(
    req.params.id,
    { optimizedDescription: content },
    { new: true }
  );
  if (!jd) return res.status(404).json({ message: 'JD not found' });
  res.json(jd);
});

// DELETE /jd/:id
export const deleteJd = asyncHandler(async (req, res) => {
  if (!isValidId(req.params.id)) return badId(res);
  const jd = await JobDescription.findByIdAndDelete(req.params.id);
  if (!jd) return res.status(404).json({ message: 'JD not found' });
  await HiringPipeline.deleteMany({ jobId: jd._id });   // no pipeline entries left pointing at a deleted job
  res.json({ message: 'JD deleted successfully' });
});
