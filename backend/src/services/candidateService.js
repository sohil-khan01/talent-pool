import { Candidate } from '../models/Candidate.js';
import { Member } from '../models/Member.js';
import { containsRegex, escapeRegex } from '../utils/regex.js';
import { deleteFile } from '../utils/fileHelper.js';
import { analyzeMatch, requirementsFromText, toMatchRow } from './candidateMatchService.js';
import { HiringPipeline } from '../models/HiringPipeline.js';

// Only these may be used as a sort key (sortBy comes straight from the query string)
const SORTABLE_FIELDS = new Set(['createdAt', 'updatedAt', 'name', 'email', 'phone']);

// The Candidates tab / candidate lists use these older field names. Accept them on
// update and return them on read, mapped onto the real schema fields.
const UPDATE_ALIASES = { candidateSource: 'source', candidateThread: 'threadType', department: 'degree' };

// Shapes the profile screen reads for each resume section. Stored entries use the database
// names (position, institution, title, technologies); the screen also looks for role, school, name, tech.
const yearOf = (d) => (d ? String(new Date(d).getFullYear()) : '');
const mapEducation = (e) => ({
  degree: e.degree || '',
  institution: e.institution || '',
  school: e.institution || '',
  year: e.year || yearOf(e.yearOfCompletion),
  score: e.score || '',
});
const mapExperience = (e) => ({
  company: e.company || '',
  position: e.position || '',
  role: e.position || '',
  duration: e.duration || '',
  description: e.description || '',
  achievements: e.achievements || [],
});
const mapProject = (p) => ({
  title: p.title || '',
  name: p.title || '',
  description: p.description || '',
  details: p.details || [],
  technologies: p.technologies || [],
  tech: p.technologies || [],
  link: p.link || '',
});

export class CandidateService {
  static async getAll(page = 0, size = 5, sortBy = 'createdAt', sortDir = 'desc', search = '') {
    try {
      page = Number.isFinite(page) && page > 0 ? page : 0;
      size = Number.isFinite(size) && size > 0 ? Math.min(size, 1000) : 5;
      const skip = page * size;
      let query = {};

      if (search) {
        const re = containsRegex(search);
        query = { $or: [{ name: re }, { email: re }, { skills: { $in: [re] } }] };
      }

      const dir = sortDir === 'asc' ? 1 : -1;
      const sortObj = { [SORTABLE_FIELDS.has(sortBy) ? sortBy : 'createdAt']: dir, _id: dir };

      const total = await Candidate.countDocuments(query);
      const candidates = await Candidate.find(query)
        .sort(sortObj)
        .skip(skip)
        .limit(size);

      // Transform candidates to include id field
      const transformedCandidates = candidates.map(c => ({
        id: c._id.toString(),
        _id: c._id,
        name: c.name,
        email: c.email,
        phone: c.phone,
        location: c.location || '',
        title: c.title || '',
        totalExperience: c.totalExperience || '',
        skills: c.skills,
        softSkills: c.softSkills || [],
        experience: (c.experience || []).map(mapExperience),
        education: (c.education || []).map(mapEducation),
        projects: (c.projects || []).map(mapProject),
        source: c.source,
        threadType: c.threadType,
        candidateSource: c.source,
        candidateThread: c.threadType,
        profileImagePath: c.profileImagePath,
        collegeName: c.collegeName,
        degree: c.degree,
        branch: c.branch,
        yearOfPassing: c.yearOfPassing,
        professionalSummary: c.professionalSummary,
        location: c.location,
        createdAt: c.createdAt,
        updatedAt: c.updatedAt,
        isMember: c.isMember,
        // Candidates added by resume upload keep their degree inside education[]
        department: c.degree || c.education?.[0]?.degree || ''
      }));

      return {
        page: {
          content: transformedCandidates,
          totalElements: total,
          totalPages: Math.ceil(total / size),
          currentPage: page,
          pageSize: size
        }
      };
    } catch (error) {
      throw new Error(`Failed to get candidates: ${error.message}`);
    }
  }

  static async getById(id) {
    const candidate = await Candidate.findById(id);
    if (!candidate) throw Object.assign(new Error('Candidate not found'), { status: 404 });
    return candidate;
  }

  static async getProfile(id) {
    const candidate = await Candidate.findById(id);
    if (!candidate) throw Object.assign(new Error('Candidate not found'), { status: 404 });
    const c = candidate.toObject();

    return {
      id: String(c._id),
      name: c.name,
      email: c.email,
      phone: c.phone,
      location: c.location || '',
      title: c.title || '',
      linkedin: c.linkedin || '',
      github: c.github || '',
      portfolio: c.portfolio || '',
      totalExperience: c.totalExperience || '',
      profileImage: c.profileImagePath ? `/${c.profileImagePath}` : null,
      source: c.source,
      threadType: c.threadType,
      collegeName: c.collegeName,
      degree: c.degree,
      branch: c.branch,
      yearOfPassing: c.yearOfPassing,
      // the profile screen reads skills as { technical, soft }
      skills: { technical: c.skills || [], soft: c.softSkills || [] },
      experience: (c.experience || []).map(mapExperience),
      education: (c.education || []).map(mapEducation),
      projects: (c.projects || []).map(mapProject),
      certifications: c.certifications || [],
      achievements: c.achievements || [],
      professionalSummary: c.professionalSummary || '',
      isMember: c.isMember,
      hasResumeFile: !!c.resumePath,
      resumeFileName: c.resumeFileName || '',
      createdAt: c.createdAt,
      updatedAt: c.updatedAt,
    };
  }

  static async getStats() {
    try {
      const total = await Candidate.countDocuments();
      const active = await Candidate.countDocuments({ threadType: 'ACTIVE' });
      const passive = await Candidate.countDocuments({ threadType: 'PASSIVE' });
      const members = await Member.countDocuments({ status: 'ACTIVE' });
      const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
      const newThisWeek = await Candidate.countDocuments({ createdAt: { $gte: weekAgo } });

      return {
        totalCandidates: total,
        newThisWeek,
        activePositions: 5,
        totalMembers: members,
        activeCandidates: active,
        passiveCandidates: passive
      };
    } catch (error) {
      throw new Error(`Failed to get stats: ${error.message}`);
    }
  }

  static async getRecent(limit = 3) {
    try {
      const candidates = await Candidate.find()
        .sort({ createdAt: -1 })
        .limit(parseInt(limit));

      // Return array of properly formatted candidates
      return candidates.map(c => ({
        id: c._id.toString(),
        name: c.name || 'Unknown',
        email: c.email || 'N/A',
        phone: c.phone || 'N/A',
        profileImage: c.profileImagePath ? `/${c.profileImagePath}` : null,
        source: c.source,
        threadType: c.threadType,
        skills: c.skills || [],
        education: c.education || [],
        department: c.degree || '',
        createdAt: c.createdAt,
        username: c.name
      }));
    } catch (error) {
      console.error('Error in getRecent:', error);
      throw new Error(`Failed to get recent candidates: ${error.message}`);
    }
  }

  static async createManual(data) {
    const name = String(data?.name ?? '').trim();
    const email = String(data?.email ?? '').trim().toLowerCase();
    if (!name || !email) throw Object.assign(new Error('Name and email are required'), { status: 400 });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw Object.assign(new Error('Invalid email address'), { status: 400 });
    if (await Candidate.exists({ email: new RegExp('^' + escapeRegex(email) + '$', 'i') })) {
      throw Object.assign(new Error('A candidate with this email already exists'), { status: 409 });
    }
    try {
      const candidate = new Candidate({
        name,
        email,
        phone: data.phone,
        collegeName: data.collegeName,
        degree: data.degree,
        branch: data.branch,
        yearOfPassing: data.yearOfPassing,
        source: data.source || 'DIRECT_APPLY',
        threadType: data.status || 'ACTIVE',
        skills: data.skills || [],
        experience: data.experience || [],
        education: data.education || [],
        projects: data.projects || [],
        professionalSummary: data.professionalSummary,
        isMember: false
      });

      await candidate.save();
      return candidate;
    } catch (error) {
      throw error;
    }
  }

  static async update(id, data = {}) {
    // Translate the older field names onto the schema; ids/timestamps are never client-writable
    const update = {};
    for (const [key, value] of Object.entries(data)) {
      if (['_id', 'id', '__v', 'createdAt', 'updatedAt'].includes(key)) continue;
      update[UPDATE_ALIASES[key] ?? key] = value;
    }
    if (typeof update.email === 'string') update.email = update.email.trim();

    let candidate;
    try {
      candidate = await Candidate.findByIdAndUpdate(id, update, { new: true, runValidators: true });
    } catch (error) {
      if (error.code === 11000) {
        throw Object.assign(new Error('Another candidate already uses this email'), { status: 409 });
      }
      throw Object.assign(new Error(`Failed to update candidate: ${error.message}`), { status: error.name === 'ValidationError' ? 400 : 500 });
    }
    if (!candidate) throw Object.assign(new Error('Candidate not found'), { status: 404 });
    return candidate;
  }

  static async delete(id) {
    const candidate = await Candidate.findByIdAndDelete(id);
    if (!candidate) throw Object.assign(new Error('Candidate not found'), { status: 404 });
    // Remove the stored resume and photo too, so deleted candidates leave nothing on disk.
    for (const p of [candidate.resumePath, candidate.profileImagePath]) { if (p) deleteFile(p); }
    await HiringPipeline.deleteMany({ candidateId: candidate._id });
    return { message: 'Candidate deleted successfully' };
  }

  static async uploadResume(candidateId, file, candidateData) {
    try {
      let candidate = candidateId ? await Candidate.findById(candidateId).catch(() => null) : null;

      if (!candidate) {
        candidate = new Candidate({
          name: candidateData?.name || 'Unknown',
          email: candidateData?.email || `unknown_${Date.now()}@tpms.local`,
          source: candidateData?.source || 'DIRECT_APPLY',
          threadType: candidateData?.status || 'ACTIVE',
        });
      }

      // Save to disk via fileHelper
      const { saveResume } = await import('../utils/fileHelper.js');
      candidate.resumePath     = await saveResume(file.buffer, file.originalname, file.mimetype);
      candidate.resumeFileName = file.originalname;
      candidate.resumeFileType = file.mimetype;
      await candidate.save();

      return { success: true, message: 'Resume uploaded successfully', candidateId: candidate._id.toString() };
    } catch (error) {
      throw new Error(`Failed to upload resume: ${error.message}`);
    }
  }

  static async getResume(candidateId) {
    try {
      const candidate = await Candidate.findById(candidateId).select('resumePath resumeFileName resumeFileType');
      if (!candidate?.resumePath) throw new Error('Resume not found');
      return candidate;
    } catch (error) {
      throw new Error(`Failed to get resume: ${error.message}`);
    }
  }

  // ── Search / matching ──────────────────────────────────────────────────────
  // All of these score candidates with analyzeMatch (candidateMatchService.js) so the Talent Radar,
  // Uploaded JDs, Resume Customizer and the profile Analysis tab agree with each other.
  static async searchByJdText(jdText, { minScore = 0, topN = 50, experienceMatch = null } = {}) {
    const requirements = requirementsFromText(jdText);
    const all = await Candidate.find().lean();
    return all
      .map((c) => toMatchRow(c, requirements))
      .filter((r) => r.score >= minScore && (!experienceMatch || r.experienceMatch === experienceMatch))
      .sort((a, b) => b.score - a.score)
      .slice(0, topN);
  }

  static async searchByJdId(jdId) {
    const { JobDescription } = await import('../models/JobDescription.js');
    const jd = await JobDescription.findById(jdId).lean();
    if (!jd) throw Object.assign(new Error('JD not found'), { status: 404 });
    const text = jd.optimizedDescription || jd.originalDescription || '';
    const fromText = requirementsFromText(text);
    const requirements = { skills: jd.skills?.length ? jd.skills : fromText.skills, experience: jd.experience || fromText.experience };
    const all = await Candidate.find().lean();
    return all.map((c) => toMatchRow(c, requirements)).sort((a, b) => b.score - a.score).slice(0, 50);
  }

  static async analyzeForJd(candidateId, jdId) {
    const { JobDescription } = await import('../models/JobDescription.js');
    const [candidate, jd] = await Promise.all([
      Candidate.findById(candidateId).lean(),
      JobDescription.findById(jdId).lean(),
    ]);
    if (!candidate) throw Object.assign(new Error('Candidate not found'), { status: 404 });
    if (!jd) throw Object.assign(new Error('Job description not found'), { status: 404 });
    return { ...analyzeMatch(candidate, jd), jobId: String(jd._id), jobTitle: jd.title };
  }

  static async scoreCandidate(candidateId, jdText) {
    const candidate = await Candidate.findById(candidateId).lean();
    if (!candidate) throw Object.assign(new Error('Candidate not found'), { status: 404 });
    return toMatchRow(candidate, requirementsFromText(jdText));
  }
}
