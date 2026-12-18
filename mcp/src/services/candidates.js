import { Candidate } from '../models.js';
import { aggregate, aggregatePage, countDocs, findOne, oid, pageInfo } from '../utils/db.js';
import { cleanText, maskEmail, maskPhone, UntrustedText } from '../utils/sanitize.js';
import { dateCondition } from '../utils/time.js';
import { notFound } from '../utils/errors.js';

export const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export const containsRe = (s) => new RegExp(escapeRegex(String(s).trim()), 'i');

/** "React.js" matches "React", "ReactJS", "react.js"; "Java" does not match "JavaScript". */
export const skillRe = (term) => {
  const base = String(term).trim().toLowerCase().replace(/\s*\.?\s*js$/i, '');
  const core = escapeRegex(base || String(term).trim().toLowerCase());
  return new RegExp(`^\\s*${core}(\\s*\\.?\\s*js)?\\s*$`, 'i'); // ".js" is optional on both sides
};

/** Years parsed from the free-text totalExperience ("3.5 years", "8 months"). Takes the first number; "3 yrs 6 mo" counts as 3. */
const EXP_TEXT = { $ifNull: ['$totalExperience', ''] };
export const EXPERIENCE_YEARS_EXPR = {
  $let: {
    vars: { m: { $regexFind: { input: EXP_TEXT, regex: '(\\d+(?:\\.\\d+)?)' } } },
    in: {
      $cond: [
        { $eq: ['$$m', null] }, null,
        { $let: {
          vars: { n: { $toDouble: '$$m.match' } },
          in: { $cond: [
            { $and: [
              { $regexMatch: { input: EXP_TEXT, regex: 'month|mo\\b', options: 'i' } },
              { $not: [{ $regexMatch: { input: EXP_TEXT, regex: 'year|yr', options: 'i' } }] },
            ] },
            { $divide: ['$$n', 12] }, '$$n',
          ] },
        } },
      ],
    },
  },
};

export const SORTS = {
  newest: { createdAt: -1, _id: -1 },
  oldest: { createdAt: 1, _id: 1 },
  name: { name: 1, _id: 1 },
  experience: { expYears: -1, _id: 1 },
};

/** Builds the $match/$addFields stages from validated filter values. Values are only ever used as literals or escaped regexes. */
export function candidateStages(f = {}) {
  const and = [];
  if (f.candidateId) and.push({ _id: oid(f.candidateId) });
  if (f.name) and.push({ name: containsRe(f.name) });
  if (f.q) {
    const re = containsRe(f.q);
    and.push({ $or: [{ name: re }, { title: re }, { location: re }, { skills: re }, { professionalSummary: re }, { 'experience.position': re }] });
  }
  for (const s of f.skills || []) and.push({ skills: skillRe(s) });
  if (f.anySkills?.length) and.push({ $or: f.anySkills.map((s) => ({ skills: skillRe(s) })) });
  if (f.education) {
    const re = containsRe(f.education);
    and.push({ $or: [{ 'education.degree': re }, { 'education.institution': re }, { degree: re }, { collegeName: re }, { branch: re }] });
  }
  if (f.designation) and.push({ title: containsRe(f.designation) });
  if (f.jobRole) {
    const re = containsRe(f.jobRole);
    and.push({ $or: [{ title: re }, { 'experience.position': re }] });
  }
  if (f.jobExperience) {
    const re = containsRe(f.jobExperience);
    and.push({ $or: [{ 'experience.position': re }, { 'experience.description': re }, { 'projects.technologies': re }] });
  }
  if (f.technology) and.push({ $or: [{ skills: skillRe(f.technology) }, { 'projects.technologies': skillRe(f.technology) }, { title: containsRe(f.technology) }] });
  if (f.status) and.push({ threadType: f.status });
  if (f.source) and.push({ source: f.source });
  if (f.location) and.push({ location: containsRe(f.location) });
  if (f.hasResume === true) and.push({ resumePath: { $nin: [null, ''] } });
  if (f.hasResume === false) and.push({ $or: [{ resumePath: null }, { resumePath: '' }] });
  const created = dateCondition(f.fromDate, f.toDate);
  if (created) and.push({ createdAt: created });
  if (f.createdSince) and.push({ createdAt: f.createdSince });

  const stages = [];
  if (and.length) stages.push({ $match: { $and: and } });
  stages.push({ $addFields: { expYears: EXPERIENCE_YEARS_EXPR } });
  const exp = {};
  if (f.minExperience !== undefined) exp.$gte = f.minExperience;
  if (f.maxExperience !== undefined) exp.$lte = f.maxExperience;
  if (Object.keys(exp).length) stages.push({ $match: { expYears: exp } });
  return stages;
}

export const SUMMARY_PROJECTION = {
  name: 1, title: 1, location: 1, totalExperience: 1, expYears: 1, source: 1, threadType: 1, createdAt: 1, resumePath: 1,
  skills: { $slice: ['$skills', 25] },
};

export const toSummary = (c) => ({
  candidateId: String(c._id),
  name: cleanText(c.name, 120),
  currentDesignation: cleanText(c.title, 120) || null,
  location: cleanText(c.location, 120) || null,
  experienceText: cleanText(c.totalExperience, 40) || null,
  experienceYears: c.expYears == null ? null : Math.round(c.expYears * 10) / 10,
  skills: (c.skills || []).map((s) => cleanText(s, 60)),
  status: c.threadType,
  source: c.source,
  registeredAt: c.createdAt,
  hasResume: Boolean(c.resumePath),
});

export async function searchCandidates(filters, { page, limit, sort = 'newest' }) {
  const { rows, total } = await aggregatePage(
    Candidate,
    [...candidateStages(filters), { $project: SUMMARY_PROJECTION }],
    { page, limit, sort: SORTS[sort] || SORTS.newest },
  );
  return { items: rows.map(toSummary), pagination: pageInfo(page, limit, total), total };
}

export async function countCandidates(filters = {}) {
  const out = await aggregate(Candidate, [...candidateStages(filters), { $count: 'n' }]);
  return out[0]?.n || 0;
}

/** Fields never returned to the model: contact details (unless permitted), disk paths, photo path. */
const DETAIL_PROJECTION = { email: 1, phone: 1, linkedin: 1, github: 1, portfolio: 1, name: 1, title: 1, location: 1, totalExperience: 1, source: 1, threadType: 1,
  education: 1, experience: 1, projects: 1, skills: 1, softSkills: 1, professionalSummary: 1, certifications: 1, achievements: 1, createdAt: 1, updatedAt: 1,
  resumePath: 1, resumeFileName: 1, resumeFileType: 1, collegeName: 1, degree: 1, branch: 1 };

export async function loadCandidate(candidateId) {
  const c = await findOne(Candidate, { _id: candidateId }, DETAIL_PROJECTION);
  if (!c) throw notFound('Candidate');
  return c;
}

export const contactFor = (c, includeFull) => includeFull
  ? { email: c.email || null, phone: c.phone || null, linkedin: c.linkedin || null, github: c.github || null, portfolio: c.portfolio || null, masked: false }
  : { email: maskEmail(c.email), phone: maskPhone(c.phone), masked: true };

export function resumeParts(c, t = new UntrustedText()) {
  return {
    summary: t.add(c.professionalSummary, 1200),
    skills: { technical: (c.skills || []).map((s) => cleanText(s, 60)), soft: (c.softSkills || []).map((s) => cleanText(s, 60)) },
    experience: (c.experience || []).slice(0, 30).map((e) => ({
      company: cleanText(e.company, 120), role: cleanText(e.position, 120), duration: cleanText(e.duration, 60),
      description: t.add(e.description, 700), achievements: (e.achievements || []).slice(0, 8).map((a) => t.add(a, 300)),
    })),
    education: [
      ...(c.education || []).map((e) => ({ degree: cleanText(e.degree, 120), institution: cleanText(e.institution, 160), year: cleanText(e.year, 30), score: cleanText(e.score, 30) })),
    ],
    certifications: (c.certifications || []).map((x) => cleanText(typeof x === 'string' ? x : x?.name, 150)),
    projects: (c.projects || []).slice(0, 20).map((p) => ({ title: cleanText(p.title, 120), description: t.add(p.description, 500), technologies: (p.technologies || []).map((x) => cleanText(x, 50)), })),
    achievements: (c.achievements || []).slice(0, 15).map((a) => t.add(a, 300)),
  };
}

/** Parsing status is not stored by the app. It is derived from what the resume parser left on the record. */
export const parsingStatus = (c) => {
  const hasFile = Boolean(c.resumePath);
  const extracted = Boolean((c.skills || []).length || (c.experience || []).length || (c.education || []).length || cleanText(c.professionalSummary, 5));
  if (!hasFile) return 'NO_RESUME_UPLOADED';
  return extracted ? 'PARSED' : 'PARSING_FAILED_OR_EMPTY';
};

export { countDocs };

