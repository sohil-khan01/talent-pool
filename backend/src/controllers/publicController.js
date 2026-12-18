/**
 * Endpoints that candidates use WITHOUT an admin login:
 *   - the online test portal (/test)       POST /public/test/login, then a candidate token for the rest
 *   - the fresher registration form (/register)
 *
 * The test portal token is scoped to one candidate and one schedule. Every handler below takes the
 * candidate id and schedule id from that token, never from the request body, so a candidate can only
 * read and submit their own test.
 */
import fs from 'node:fs';
import { Candidate } from '../models/Candidate.js';
import { Question } from '../models/Question.js';
import { InterviewSchedule } from '../models/InterviewSchedule.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { generateToken } from '../config/jwt.js';
import { escapeRegex } from '../utils/regex.js';
import { saveProfileImage, deleteFile } from '../utils/fileHelper.js';
import { checkPhotoFile } from '../utils/uploadRules.js';
import { mapQuestion, mapSchedule, populateSchedule, startSchedule, submitTest } from './testController.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const TOKEN_LIFETIME = '12h';
const ACTIVE = ['SCHEDULED', 'IN_PROGRESS'];
const exactEmail = (email) => new RegExp(`^${escapeRegex(email)}$`, 'i');
const hasPhoto = (c) => !!c?.profileImagePath && fs.existsSync(c.profileImagePath);

// ── POST /public/test/login  { email, scheduleId? } ──────────────────────────
export const portalLogin = asyncHandler(async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  if (!EMAIL_RE.test(email)) return res.status(400).json({ message: 'Please enter a valid email address.' });
  const re = exactEmail(email);
  const candidate = await Candidate.findOne({ email: re });
  const owner = [{ candidateEmail: re }, ...(candidate ? [{ candidateId: candidate._id }] : [])];
  const scheduleId = /^[a-f\d]{24}$/i.test(String(req.body?.scheduleId || '')) ? req.body.scheduleId : null;
  const where = { $or: owner, ...(scheduleId ? { _id: scheduleId } : {}) };

  const schedule = await populateSchedule(InterviewSchedule.findOne({ ...where, status: { $in: ACTIVE } }).sort({ _id: -1 }));
  if (!schedule) {
    const done = await InterviewSchedule.exists({ ...where, status: 'COMPLETED' });
    return res.status(done ? 409 : 404).json({
      message: done
        ? 'You have already completed this test. Our team will contact you with the next steps.'
        : 'No test is scheduled for this email. Please check the email address or contact HR.',
    });
  }
  const person = candidate || (schedule.candidateId?._id ? await Candidate.findById(schedule.candidateId._id) : null);
  if (!person) return res.status(404).json({ message: 'We could not find your candidate profile. Please contact HR.' });

  const token = generateToken(
    { role: 'CANDIDATE', candidateId: String(person._id), scheduleId: String(schedule._id), email: person.email },
    TOKEN_LIFETIME,
  );
  res.json({
    token,
    candidate: {
      id: String(person._id),
      candidateId: String(person._id),
      name: person.name,
      candidateName: person.name,
      email: person.email,
      phoneNumber: person.phone || '',
      hasProfileImage: hasPhoto(person),
    },
    schedule: mapSchedule(schedule),
  });
});

/** The schedule this token belongs to, or an error response. */
const mySchedule = async (req, res, { allowCompleted = false } = {}) => {
  const schedule = await InterviewSchedule.findById(req.candidate.scheduleId).populate('categoryIds', 'name');
  if (!schedule) { res.status(404).json({ message: 'This test is no longer available. Please contact HR.' }); return null; }
  if (!allowCompleted && !ACTIVE.includes(schedule.status)) {
    res.status(409).json({ message: `This test is ${schedule.status.toLowerCase().replace('_', ' ')} and cannot be taken.` });
    return null;
  }
  return schedule;
};

// ── GET /public/test/questions ───────────────────────────────────────────────
// The server picks the questions (from the schedule's categories and difficulty levels) and never sends the answers.
export const portalQuestions = asyncHandler(async (req, res) => {
  const schedule = await mySchedule(req, res);
  if (!schedule) return;
  const query = { isActive: true };
  const catIds = (schedule.categoryIds || []).filter(Boolean).map((c) => c._id);
  if (catIds.length) query.categoryId = { $in: catIds };
  if (schedule.difficultyLevels?.length) query.difficultyLevel = { $in: schedule.difficultyLevels };
  const pool = await Question.find(query).populate('categoryId', 'name');
  const wanted = schedule.maxQuestion || 10;
  const picked = pool.sort(() => Math.random() - 0.5).slice(0, wanted);
  if (picked.length === 0) return res.status(404).json({ message: 'No questions are available for this test. Please contact HR.' });
  res.json({
    requested: wanted,
    questions: picked.map((q) => {
      const m = mapQuestion(q);
      return {
        questionId: m.questionId,
        questionText: m.questionText,
        difficultyLevel: m.difficultyLevel,
        marks: m.marks,
        category: m.category,
        options: m.options.map(({ optionId, optionLabel, optionText }) => ({ optionId, optionLabel, optionText })),
      };
    }),
  });
});

// ── POST /public/test/start ──────────────────────────────────────────────────
export const portalStart = (req, res, next) => {
  req.params = { ...req.params, id: req.candidate.scheduleId };
  return startSchedule(req, res, next);
};

// ── POST /public/test/submit ─────────────────────────────────────────────────
export const portalSubmit = asyncHandler(async (req, res, next) => {
  const schedule = await mySchedule(req, res, { allowCompleted: true });
  if (!schedule) return;
  if (schedule.status === 'COMPLETED') return res.status(409).json({ message: 'This test has already been submitted.' });
  // identity comes from the token, whatever the body says
  req.body = { ...req.body, candidateId: req.candidate.candidateId, interviewId: req.candidate.scheduleId };
  return submitTest(req, res, next);
});

// ── GET /public/test/profile-image ───────────────────────────────────────────
export const portalPhotoStatus = asyncHandler(async (req, res) => {
  const c = await Candidate.findById(req.candidate.candidateId).select('profileImagePath');
  if (!c) return res.status(404).json({ message: 'Candidate not found', hasImage: false });
  res.json(hasPhoto(c) ? { hasImage: true, imagePath: `/${c.profileImagePath}` } : { hasImage: false, imagePath: null });
});

// ── POST /public/test/profile-image  (multipart, any field name) ─────────────
export const portalPhotoUpload = asyncHandler(async (req, res) => {
  const file = (req.files || []).find((f) => /^image\//.test(f.mimetype)) || (req.files || [])[0];
  if (!file) return res.status(400).json({ message: 'No image provided' });
  checkPhotoFile(file);
  const c = await Candidate.findById(req.candidate.candidateId);
  if (!c) return res.status(404).json({ message: 'Candidate not found' });
  const saved = await saveProfileImage(file.buffer);
  const old = c.profileImagePath;
  c.profileImagePath = saved;
  try {
    await c.save();
  } catch (err) {
    deleteFile(saved);
    throw err;
  }
  if (old && old !== saved) deleteFile(old);
  res.json({ success: true, imagePath: `/${saved}` });
});

// ── POST /public/fresher-registration ────────────────────────────────────────
const DEGREES = ['B.Tech', 'BCA', 'MCA', 'M.Tech', 'BSc CS', 'MSc CS', 'BE'];
export const fresherRegistration = asyncHandler(async (req, res) => {
  const b = req.body || {};
  const v = (x) => String(x ?? '').trim();
  const data = {
    name: v(b.name), email: v(b.email).toLowerCase(), phone: v(b.phone),
    collegeName: v(b.collegeName), degree: v(b.degree), branch: v(b.branch), yearOfPassing: v(b.yearOfPassing),
  };
  const errors = {};
  if (!data.name) errors.name = 'Name is required';
  if (!EMAIL_RE.test(data.email)) errors.email = 'Invalid email format';
  if (!/^\d{10}$/.test(data.phone)) errors.phone = 'Phone must be 10 digits';
  if (!data.collegeName) errors.collegeName = 'College name is required';
  if (!DEGREES.includes(data.degree)) errors.degree = 'Degree is required';
  if (!data.branch) errors.branch = 'Branch is required';
  if (!/^\d{4}$/.test(data.yearOfPassing)) errors.yearOfPassing = 'Year of passing is required';
  if (Object.keys(errors).length) return res.status(400).json({ success: false, message: 'Please fix the highlighted fields', errors });

  if (await Candidate.exists({ email: exactEmail(data.email) })) {
    return res.status(409).json({ success: false, message: 'This email is already registered. Our team will contact you.', errors: { email: 'Already registered' } });
  }
  await Candidate.create({
    name: data.name, email: data.email, phone: data.phone,
    collegeName: data.collegeName, degree: data.degree, branch: data.branch,
    yearOfPassing: new Date(Date.UTC(Number(data.yearOfPassing), 5, 30)),
    source: 'DIRECT_APPLY', threadType: 'ACTIVE', isMember: false,
  });
  res.status(201).json({ success: true, message: 'Registration received.' });
});
