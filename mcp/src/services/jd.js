import { JobDescription, Candidate } from '../models.js';
import { findOne, findMany } from '../utils/db.js';
import { notFound, badInput } from '../utils/errors.js';
import { analyzeMatch } from '../../../backend/src/services/candidateMatchService.js'; // the app's own rule-based matcher
import { cleanText } from '../utils/sanitize.js';
import { escapeRegex, skillRe } from './candidates.js';

export const MATCH_METHOD = 'Rule-based, from the website\'s Analysis tab (candidateMatchService.analyzeMatch): score = required-skill coverage x 70% + experience-vs-JD-years x 30% (skills 100% when the JD states no years). Uses only documented skills, experience and projects. No age, gender, religion, caste, race, disability, marital status or photo is used.';
export const MATCH_LIMITS = 'Keyword matching can miss synonyms and over-credit mentions. The score is a screening aid for a human reviewer, not a hiring or rejection decision.';

export const JD_PROJECTION = { title: 1, skills: 1, experience: 1, status: 1, createdAt: 1, updatedAt: 1 };

export async function loadJd(jobId, projection = JD_PROJECTION) {
  const jd = await findOne(JobDescription, { _id: jobId }, projection);
  if (!jd) throw notFound('Job description');
  return jd;
}

/** Resolves a job by id or by (partial) title; a title must identify exactly one job. */
export async function resolveJd({ jobId, jobTitle }) {
  if (jobId) return loadJd(jobId);
  if (!jobTitle) throw badInput('Provide jobId or jobTitle');
  const found = await findMany(JobDescription, { title: new RegExp(escapeRegex(jobTitle), 'i') }, { projection: JD_PROJECTION, limit: 6, sort: { createdAt: -1 } });
  if (!found.length) throw notFound('Job description');
  if (found.length > 1) throw badInput(`"${cleanText(jobTitle, 60)}" matches several job descriptions (${found.slice(0, 5).map((j) => `${j.title} [${j._id}]`).join('; ')}). Use jobId.`);
  return found[0];
}

export const toJdSummary = (j) => ({
  jobId: String(j._id), title: cleanText(j.title, 150), requiredSkills: (j.skills || []).map((s) => cleanText(s, 60)),
  experienceRequired: cleanText(j.experience, 60) || null, status: j.status, createdAt: j.createdAt,
});

export const comparison = (candidate, jd) => {
  const r = analyzeMatch(candidate, jd);
  return { matchScore: r.matchScore, matchedSkills: r.matchedSkills, missingSkills: r.missingSkills, strengths: r.strengths, concerns: r.concerns };
};

const MATCH_FIELDS = { name: 1, title: 1, skills: 1, totalExperience: 1, experience: 1, projects: 1, certifications: 1, professionalSummary: 1, softSkills: 1, createdAt: 1 };

/** Scores candidates whose listed skills overlap the JD (prefilter in the DB, cap 500), sorted best first. */
export async function matchCandidates(jd, { minScore = 0 } = {}) {
  const skills = (jd.skills || []).filter(Boolean);
  if (!skills.length) throw badInput('This job description lists no skills to compare against.');
  const pool = await findMany(Candidate, { $or: skills.map((s) => ({ skills: skillRe(s) })) }, { projection: MATCH_FIELDS, limit: 500, sort: { createdAt: -1 } });
  const rows = pool.map((c) => ({ c, r: analyzeMatch(c, jd) })).filter((x) => x.r.matchScore >= minScore)
    .sort((a, b) => b.r.matchScore - a.r.matchScore || String(a.c.name).localeCompare(String(b.c.name)));
  return { rows, evaluated: pool.length };
}
