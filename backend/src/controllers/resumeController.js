import { Candidate } from '../models/Candidate.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { saveProfileImage, saveResume, deleteFile } from '../utils/fileHelper.js';
import { checkResumeFile, checkPhotoFile } from '../utils/uploadRules.js';
import { ResumeParserService, applyParsedResume, summariseParsed } from '../services/resumeParserService.js';
import { escapeRegex } from '../utils/regex.js';
import mongoose from 'mongoose';
import fs from 'fs';
import { sendEmail, buildResumeEmail } from '../services/emailService.js';

// ── helpers ───────────────────────────────────────────────────────────────────

const pickResumeFile = (files = []) =>
  files.find(f => ['file', 'resume', 'document'].includes(f.fieldname)) || files[0] || null;

const pickPhotoFile = (files = []) =>
  files.find(f => ['profilePhoto', 'photo', 'image'].includes(f.fieldname)) || null;

/** Returns true only for a valid 24-hex MongoDB ObjectId */
const isValidId = (id) =>
  id &&
  id !== 'undefined' &&
  id !== 'null' &&
  mongoose.Types.ObjectId.isValid(id);

const sameEmail = (email) => new RegExp(`^${escapeRegex(email)}$`, 'i');

/** Reads the resume. Never throws: a file that cannot be read comes back as { data: null, error }. */
const readResume = async (resumeFile) => {
  try {
    return { ...(await ResumeParserService.parseResume(resumeFile.buffer)), error: null };
  } catch (err) {
    if (err.name !== 'ResumeReadError') console.error('Unexpected error while reading a resume:', err);
    return { data: null, parsedBy: null, error: err.message };
  }
};

/** Maps readResume()'s result onto the names detailsResponse() expects. */
const outcome = (read) => ({ parsed: read.data, parsedBy: read.parsedBy, aiError: read.aiError, readError: read.error });

/** Rejects a bad resume (and photo, when sent) before any parsing or saving happens. */
const checkUploads = (resumeFile, photoFile) => {
  checkResumeFile(resumeFile);
  if (photoFile) checkPhotoFile(photoFile);
};

/**
 * Saves the new resume (uploads/resumes) and photo (uploads/profiles) and then the candidate.
 * Each file write is verified on disk and throws if it failed, so the database only ever gets
 * a resumePath / profileImagePath that really exists. The old files are removed only after the
 * database save succeeded; if anything fails, the files written by this call are removed again
 * and the candidate keeps its previous ones.
 */
const persistCandidate = async (candidate, resumeFile, photoFile) => {
  const oldResume = candidate.resumePath;
  const oldPhoto = candidate.profileImagePath;
  let newResume = null;
  let newPhoto = null;
  try {
    const contentType = checkResumeFile(resumeFile);
    newResume = await saveResume(resumeFile.buffer, resumeFile.originalname);
    if (photoFile) newPhoto = await saveProfileImage(photoFile.buffer);

    candidate.resumePath     = newResume;
    candidate.resumeFileName = resumeFile.originalname;
    candidate.resumeFileType = contentType;
    if (newPhoto) candidate.profileImagePath = newPhoto;
    await candidate.save();
  } catch (err) {
    if (newResume) deleteFile(newResume);
    if (newPhoto) deleteFile(newPhoto);
    candidate.resumePath = oldResume;
    candidate.profileImagePath = oldPhoto;
    throw err;
  }
  if (oldResume && oldResume !== newResume) deleteFile(oldResume);
  if (newPhoto && oldPhoto && oldPhoto !== newPhoto) deleteFile(oldPhoto);
};

/** Turns the two database errors a client can cause into proper 4xx answers; anything else is rethrown. */
const answerSaveError = (res, err) => {
  if (err?.code === 11000) return res.status(409).json({ message: 'A candidate with this email already exists.' });
  if (err?.name === 'ValidationError') return res.status(400).json({ message: err.message });
  throw err;
};

const detailsResponse = (candidate, { isNew, parsed, parsedBy, aiError, readError }) => {
  const c = candidate.toObject();
  const extracted = !!parsed;
  return {
    success: true,
    message: extracted
      ? (isNew ? 'Resume uploaded and candidate details saved.' : 'Resume updated and candidate details refreshed.')
      : 'Resume saved, but its details could not be read.',
    ...(readError ? { warning: readError } : {}),
    isNewCandidate: isNew,
    detailsExtracted: extracted,
    parsedBy,                                   // 'ai' | 'rules' | null
    ...(aiError ? { aiError } : {}),
    summary: summariseParsed(parsed),
    candidateId: c._id,
    id: c._id,
    name: c.name,
    email: c.email,
    phone: c.phone,
    location: c.location,
    title: c.title,
    totalExperience: c.totalExperience,
    linkedin: c.linkedin,
    github: c.github,
    portfolio: c.portfolio,
    professionalSummary: c.professionalSummary,
    skills: c.skills,
    softSkills: c.softSkills,
    education: c.education,
    experience: c.experience,
    projects: c.projects,
    certifications: c.certifications,
    achievements: c.achievements,
    profileImage: c.profileImagePath ? `/${c.profileImagePath}` : null,
  };
};

// ── POST /resumes/upload ──────────────────────────────────────────────────────
// Admin uploads a resume. Name, email, phone, skills, education, experience, projects ... are read
// from the file itself and saved to the database; nothing has to be typed in.
export const upload = asyncHandler(async (req, res) => {
  const resumeFile = pickResumeFile(req.files);
  if (!resumeFile) return res.status(400).json({ message: 'No file provided' });
  checkUploads(resumeFile, pickPhotoFile(req.files));

  const { name, email, phone, source, status, candidateId } = req.body;
  const read = await readResume(resumeFile);
  const { data: parsed } = read;

  let candidate = null;
  if (isValidId(candidateId)) candidate = await Candidate.findById(candidateId);

  const candidateEmail = String(email || parsed?.email || '').trim().toLowerCase();
  if (!candidate && candidateEmail) candidate = await Candidate.findOne({ email: sameEmail(candidateEmail) });

  const isNew = !candidate;
  if (isNew) {
    const candidateName = String(name || parsed?.name || '').trim();
    if (!candidateName || !candidateEmail) {
      const message = read.error
        ? `Could not read this resume: ${read.error}`
        : `Could not find the candidate's ${!candidateName ? 'name' : 'email address'} in this resume. Please check the file, or add the candidate with "Add Candidate Manually".`;
      return res.status(400).json({ message });
    }
    candidate = new Candidate({
      name: candidateName,
      email: candidateEmail,
      phone: String(phone || parsed?.phone || '').trim(),
      source: source || 'DIRECT_APPLY',
      threadType: status || 'ACTIVE',
    });
  }

  applyParsedResume(candidate, parsed);

  try {
    await persistCandidate(candidate, resumeFile, pickPhotoFile(req.files));
  } catch (err) {
    return answerSaveError(res, err);
  }

  res.json(detailsResponse(candidate, { isNew, ...outcome(read) }));
});

// ── POST /resumes/new/upload ──────────────────────────────────────────────────
export const uploadNew = asyncHandler(async (req, res) => {
  const resumeFile = pickResumeFile(req.files);
  if (!resumeFile) return res.status(400).json({ message: 'No file provided' });
  checkUploads(resumeFile, null);

  const { name, email, phone, source, status } = req.body;
  if (!name || !email) return res.status(400).json({ message: 'name and email are required' });

  const read = await readResume(resumeFile);
  let candidate = await Candidate.findOne({ email: sameEmail(String(email).trim()) });
  const isNew = !candidate;
  if (isNew) {
    candidate = new Candidate({
      name: String(name).trim(),
      email: String(email).trim().toLowerCase(),
      phone: phone || read.data?.phone || '',
      source: source || 'DIRECT_APPLY',
      threadType: status || 'ACTIVE',
    });
  }
  applyParsedResume(candidate, read.data);

  try {
    await persistCandidate(candidate, resumeFile, null);
  } catch (err) {
    return answerSaveError(res, err);
  }
  res.json(detailsResponse(candidate, { isNew, ...outcome(read) }));
});

// ── POST /resumes/upload/data ─────────────────────────────────────────────────
// "Update Resume" on a candidate's profile: replaces the file and refreshes the saved details.
export const uploadData = asyncHandler(async (req, res) => {
  const resumeFile = pickResumeFile(req.files);
  if (!resumeFile) return res.status(400).json({ message: 'No file provided' });
  checkUploads(resumeFile, null);

  const { userId } = req.body;
  if (!isValidId(userId)) return res.status(400).json({ message: 'Invalid user ID' });

  const candidate = await Candidate.findById(userId);
  if (!candidate) return res.status(404).json({ message: 'Candidate not found' });

  const read = await readResume(resumeFile);
  applyParsedResume(candidate, read.data);

  try {
    await persistCandidate(candidate, resumeFile, null);
  } catch (err) {
    return answerSaveError(res, err);
  }
  res.json(detailsResponse(candidate, { isNew: false, ...outcome(read) }));
});

// ── GET /resumes/download/:candidateId ───────────────────────────────────────
export const download = asyncHandler(async (req, res) => {
  const { candidateId } = req.params;
  if (!isValidId(candidateId)) return res.status(400).json({ message: 'Invalid candidate ID' });

  const candidate = await Candidate.findById(candidateId)
    .select('resumePath resumeFileName resumeFileType');
  if (!candidate) return res.status(404).json({ message: 'Candidate not found' });

  if (!candidate.resumePath || !fs.existsSync(candidate.resumePath)) {
    return res.status(404).json({ message: 'No resume file is stored for this candidate. Please upload it again.' });
  }
  const data = await fs.promises.readFile(candidate.resumePath);

  // Header-safe filename: strip quotes / control characters, keep the original via filename*.
  const fileName = candidate.resumeFileName || 'resume.pdf';
  const asciiName = fileName.replace(/[^\x20-\x7e]|["\\]/g, '_');
  res.set('Content-Type', candidate.resumeFileType || 'application/pdf');
  res.set('Content-Disposition', `attachment; filename="${asciiName}"; filename*=UTF-8''${encodeURIComponent(fileName)}`);
  res.set('Content-Length', String(data.length));
  res.send(data);
});

// ── POST /resumes/upload-profile-image ───────────────────────────────────────
export const uploadProfileImage = asyncHandler(async (req, res) => {
  const photoFile = pickPhotoFile(req.files) || pickResumeFile(req.files);
  if (!photoFile) return res.status(400).json({ message: 'No image provided' });
  checkPhotoFile(photoFile);

  const { candidateId } = req.body;
  if (!isValidId(candidateId)) return res.status(400).json({ message: 'Invalid candidate ID' });

  const candidate = await Candidate.findById(candidateId);
  if (!candidate) return res.status(404).json({ message: 'Candidate not found' });

  // Save the new photo first and remove the old one only after the database save succeeded.
  const oldPhoto = candidate.profileImagePath;
  const saved = await saveProfileImage(photoFile.buffer);
  candidate.profileImagePath = saved;
  try {
    await candidate.save();
  } catch (err) {
    deleteFile(saved);
    throw err;
  }
  if (oldPhoto && oldPhoto !== saved) deleteFile(oldPhoto);

  res.json({ success: true, imagePath: `/${saved}` });
});

// ── GET /resumes/profile-image/:candidateId ───────────────────────────────────
export const getProfileImage = asyncHandler(async (req, res) => {
  const { candidateId } = req.params;
  if (!isValidId(candidateId)) {
    return res.status(400).json({ message: 'Invalid candidate ID', hasImage: false });
  }

  const candidate = await Candidate.findById(candidateId).select('profileImagePath');
  if (!candidate) return res.status(404).json({ message: 'Candidate not found', hasImage: false });

  // "No photo yet" is a normal state, not an error: answer 200 so the browser console
  // is not filled with red 404s for every candidate that has not uploaded one.
  if (!candidate.profileImagePath || !fs.existsSync(candidate.profileImagePath)) {
    return res.json({ imagePath: null, hasImage: false });
  }

  res.json({ imagePath: `/${candidate.profileImagePath}`, hasImage: true });
});

// ── POST /resumes/send-email  { candidateId, resumeData } ─────────────────────
// Resume Customizer "Send": emails the candidate their saved resume details. The recipient is always
// the address stored for the candidate, never one taken from the request, so this cannot be used to
// mail arbitrary people.
export const sendResumeEmail = asyncHandler(async (req, res) => {
  const { candidateId } = req.body || {};
  if (!isValidId(candidateId)) return res.status(400).json({ success: false, message: 'Invalid candidate ID' });
  const candidate = await Candidate.findById(candidateId).lean();
  if (!candidate) return res.status(404).json({ success: false, message: 'Candidate not found' });
  if (!candidate.email) return res.status(400).json({ success: false, message: 'This candidate has no email address' });
  try {
    await sendEmail({ to: candidate.email, subject: `Your resume: ${candidate.name}`, html: buildResumeEmail(candidate) });
  } catch (err) {
    return res.status(502).json({ success: false, message: `The email could not be sent: ${err.message}` });
  }
  res.json({ success: true, message: `Resume sent to ${candidate.email}` });
});
