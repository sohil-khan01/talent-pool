/**
 * Resume parsing: file -> text -> structured details.
 *
 * 1. extractResumeText   reads PDF / DOCX / RTF / TXT
 * 2. parseResumeText     rule-based parser, always runs, needs no key
 * 3. Groq AI (optional)  when GROQ_API_KEY is set, the AI reads the text too and its answer is merged
 *                        with the rule-based one (email / phone / links always come from the rules,
 *                        which are exact; the AI fills in what the rules could not find).
 *
 * Every result is passed through normalizeParsed(), so whatever produced it, the shape that
 * reaches the database is identical.
 */
import axios from 'axios';
import { extractResumeText } from './resumeTextExtractor.js';
import { parseResumeText } from './resumeHeuristicParser.js';

const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';
// Which models a Groq key may use differs per account, so when GROQ_MODEL is not set the first one that works is used
// (and remembered). Set GROQ_MODEL in .env to pin one.
const MODEL_FALLBACKS = ['openai/gpt-oss-120b', 'llama-3.3-70b-versatile', 'openai/gpt-oss-20b', 'llama-3.1-8b-instant'];
let workingModel = null;

export const isAiConfigured = () => {
  const key = (process.env.GROQ_API_KEY || '').trim();
  return !!key && !/^your[-_ ]/i.test(key);   // the .env template ships "your-groq-api-key"
};

// ─── normalising ─────────────────────────────────────────────────────────────
const str = (v, max = 500) => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '').replace(/\s+/g, ' ').trim().slice(0, max);
const uniq = (arr) => { const seen = new Set(); return arr.filter((x) => { const k = x.toLowerCase(); if (!k || seen.has(k)) return false; seen.add(k); return true; }); };
const strList = (v, maxItems = 50, maxLen = 300) => {
  const list = Array.isArray(v) ? v : typeof v === 'string' && v.trim() ? v.split(/[\n,;•]/) : [];
  return uniq(list.map((x) => str(typeof x === 'object' && x ? (x.name ?? x.title ?? '') : x, maxLen)).filter(Boolean)).slice(0, maxItems);
};
const validEmail = (e) => (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e) ? e.toLowerCase() : '');

const normaliseEducation = (list) =>
  (Array.isArray(list) ? list : []).slice(0, 10).map((e) => {
    let degree = str(e?.degree ?? e?.qualification);
    const field = str(e?.field ?? e?.branch ?? e?.major);
    if (field && degree && !degree.toLowerCase().includes(field.toLowerCase())) degree += ` in ${field}`;
    return { degree: degree || field, institution: str(e?.institution ?? e?.school ?? e?.college ?? e?.university), year: str(e?.year ?? e?.duration ?? e?.dates), score: str(e?.score ?? e?.gpa ?? e?.cgpa ?? e?.grade ?? e?.percentage) };
  }).filter((e) => e.degree || e.institution);

const normaliseExperience = (list) =>
  (Array.isArray(list) ? list : []).slice(0, 15).map((e) => ({
    company: str(e?.company ?? e?.organization ?? e?.employer),
    position: str(e?.position ?? e?.role ?? e?.title ?? e?.designation),
    duration: str(e?.duration ?? e?.dates ?? e?.period),
    description: str(e?.description ?? e?.summary, 1500),
    achievements: strList(e?.achievements ?? e?.responsibilities ?? e?.highlights ?? e?.bullets, 15, 500),
  })).filter((e) => e.company || e.position);

const normaliseProjects = (list) =>
  (Array.isArray(list) ? list : []).slice(0, 15).map((p) => ({
    title: str(p?.title ?? p?.name),
    description: str(p?.description ?? p?.summary, 1500),
    details: strList(p?.details ?? p?.highlights ?? p?.bullets ?? p?.features, 12, 500),
    technologies: strList(p?.technologies ?? p?.tech ?? p?.techStack ?? p?.tools, 20, 60),
    link: str(p?.link ?? p?.url, 300),
  })).filter((p) => p.title);

const flattenSkills = (skills, softSkills) => {
  if (skills && typeof skills === 'object' && !Array.isArray(skills)) {
    const soft = strList(skills.soft ?? skills.softSkills ?? skills.other, 20, 60);
    const technical = strList(Object.entries(skills).filter(([k]) => !/^(soft|softSkills|other)$/i.test(k)).flatMap(([, v]) => (Array.isArray(v) ? v : [])), 60, 60);
    return { skills: technical, softSkills: strList([...soft, ...(softSkills || [])], 20, 60) };
  }
  return { skills: strList(skills, 60, 60), softSkills: strList(softSkills, 20, 60) };
};

/** Coerces any parser output (rules or AI) into exactly the shape the database stores. */
export const normalizeParsed = (raw = {}) => {
  const { skills, softSkills } = flattenSkills(raw.skills, raw.softSkills);
  const certs = (Array.isArray(raw.certifications) ? raw.certifications : []).map((c) =>
    typeof c === 'object' && c ? [c.name ?? c.title, c.issuer ?? c.organization].filter(Boolean).join(' - ') : c);
  return {
    name: str(raw.name, 120),
    email: validEmail(str(raw.email, 200)),
    phone: str(raw.phone, 30),
    location: str(raw.location, 120),
    title: str(raw.title, 120),
    linkedin: str(raw.linkedin, 300),
    github: str(raw.github, 300),
    portfolio: str(raw.portfolio, 300),
    professionalSummary: str(raw.professionalSummary ?? raw.summary, 1500),
    totalExperience: str(raw.totalExperience, 40),
    skills,
    softSkills,
    education: normaliseEducation(raw.education),
    experience: normaliseExperience(raw.experience),
    projects: normaliseProjects(raw.projects),
    certifications: strList(certs, 30, 300),
    achievements: strList(raw.achievements, 30, 400),
  };
};

/** AI answer + rule-based answer -> one result. Exact things (email, phone, links, computed experience) prefer the rules. */
const mergeParsed = (ai, rules) => ({
  name: ai.name || rules.name,
  email: rules.email || ai.email,
  phone: rules.phone || ai.phone,
  location: ai.location || rules.location,
  title: ai.title || rules.title,
  linkedin: rules.linkedin || ai.linkedin,
  github: rules.github || ai.github,
  portfolio: rules.portfolio || ai.portfolio,
  professionalSummary: ai.professionalSummary || rules.professionalSummary,
  totalExperience: rules.totalExperience || ai.totalExperience,
  skills: ai.skills.length ? ai.skills : rules.skills,
  softSkills: ai.softSkills.length ? ai.softSkills : rules.softSkills,
  education: ai.education.length ? ai.education : rules.education,
  experience: ai.experience.length ? ai.experience : rules.experience,
  projects: ai.projects.length ? ai.projects : rules.projects,
  certifications: ai.certifications.length ? ai.certifications : rules.certifications,
  achievements: ai.achievements.length ? ai.achievements : rules.achievements,
});

// ─── AI ──────────────────────────────────────────────────────────────────────
const SYSTEM_PROMPT = `You extract structured data from resume text. Reply with ONE JSON object and nothing else, with exactly these keys:
{
  "name": "", "email": "", "phone": "", "location": "city, state/country", "title": "current or most recent job title",
  "linkedin": "", "github": "", "portfolio": "",
  "professionalSummary": "",
  "totalExperience": "e.g. 3.5 years (empty for freshers)",
  "skills": ["technical skills, one short item each"],
  "softSkills": [""],
  "education": [{"degree": "", "institution": "", "year": "", "score": ""}],
  "experience": [{"company": "", "position": "", "duration": "", "description": "", "achievements": [""]}],
  "projects": [{"title": "", "description": "", "details": [""], "technologies": [""], "link": ""}],
  "certifications": [""],
  "achievements": [""]
}
Rules: copy information as written in the resume, never invent anything, use "" or [] when something is not present, keep entries in the order they appear.`;

const isModelUnavailable = (err) =>
  [400, 403, 404].includes(err.response?.status) && /model/i.test(err.response?.data?.error?.message || '');

const askGroq = async (model, text, system = SYSTEM_PROMPT) => {
  const reasoning = model.startsWith('openai/gpt-oss');   // reasoning models: tokens spent thinking count towards the limit
  const { data } = await axios.post(
    GROQ_URL,
    {
      model,
      temperature: 0,
      response_format: { type: 'json_object' },
      ...(reasoning ? { max_completion_tokens: 8192, reasoning_effort: 'low' } : { max_tokens: 4096 }),
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: text.slice(0, 20000) },
      ],
    },
    { headers: { Authorization: `Bearer ${process.env.GROQ_API_KEY.trim()}`, 'Content-Type': 'application/json' }, timeout: 60000 },
  );
  const content = data?.choices?.[0]?.message?.content || '';
  return JSON.parse(content.replace(/^```(?:json)?\s*|\s*```$/g, '').trim());
};

const callGroq = async (text, system = SYSTEM_PROMPT) => {
  const pinned = (process.env.GROQ_MODEL || '').trim();
  const models = pinned ? [pinned] : workingModel ? [workingModel] : MODEL_FALLBACKS;
  let lastErr;
  for (const model of models) {
    try {
      const result = await askGroq(model, text, system);
      if (!pinned) workingModel = model;
      return result;
    } catch (err) {
      lastErr = err;
      if (!isModelUnavailable(err)) throw err;          // bad key, rate limit, timeout, bad JSON ... : trying another model will not help
      if (!pinned && workingModel === model) workingModel = null;
      console.warn(`⚠️  Groq model "${model}" is not available for this API key${models.length > 1 ? ', trying the next one' : ''}.`);
    }
  }
  throw lastErr;
};

// ─── public API ──────────────────────────────────────────────────────────────
/** Ask Groq for one JSON object (shared with the job description reader). Same model fallback as resume parsing. */
export const askGroqJson = (system, text) => callGroq(text, system);

export class ResumeParserService {
  /**
   * @param {Buffer} buffer the uploaded file
   * @returns {Promise<{ data: object, parsedBy: 'ai'|'rules', aiError?: string }>}
   * @throws ResumeReadError (status 400) when the file cannot be read at all
   */
  static async parseResume(buffer) {
    const text = await extractResumeText(buffer);
    const rules = normalizeParsed(parseResumeText(text));
    if (!isAiConfigured()) return { data: rules, parsedBy: 'rules' };

    try {
      const ai = normalizeParsed(await callGroq(text));
      return { data: mergeParsed(ai, rules), parsedBy: 'ai' };
    } catch (err) {
      const reason = err.response?.data?.error?.message || err.message;
      console.warn(`⚠️  AI resume parsing failed (${err.response?.status || 'no response'}): ${reason}. Using the built-in parser instead.`);
      return { data: rules, parsedBy: 'rules', aiError: reason };
    }
  }
}

// ─── saving onto a candidate ─────────────────────────────────────────────────
const SCHOOL_LEVEL_RE = /\b(?:10th|12th|xth|xiith|ssc|hsc|class\s+(?:10|12|x|xii)|secondary|high\s+school|intermediate)\b/i;

/**
 * Copies the details read from a resume onto a Candidate document (does not save it).
 * A value the resume did not contain never wipes what is already stored. Name, email and an
 * existing phone number are the candidate's identity and are left alone.
 */
export const applyParsedResume = (candidate, parsed) => {
  if (!parsed) return;
  for (const f of ['title', 'location', 'linkedin', 'github', 'portfolio', 'totalExperience', 'professionalSummary']) {
    if (parsed[f]) candidate[f] = parsed[f];
  }
  for (const f of ['skills', 'softSkills', 'education', 'experience', 'projects', 'certifications', 'achievements']) {
    if (parsed[f]?.length) candidate[f] = parsed[f];
  }
  if (!candidate.phone && parsed.phone) candidate.phone = parsed.phone;

  // the older screens (and the online-test candidate list) read the highest degree from these two fields
  const main = parsed.education.find((e) => e.degree && !SCHOOL_LEVEL_RE.test(e.degree)) || parsed.education[0];
  if (main) {
    if (main.degree) candidate.degree = main.degree;
    if (main.institution) candidate.collegeName = main.institution;
  }
};

/** How many details were read, for the upload response. */
export const summariseParsed = (parsed) => ({
  skills: (parsed?.skills?.length || 0) + (parsed?.softSkills?.length || 0),
  education: parsed?.education?.length || 0,
  experience: parsed?.experience?.length || 0,
  projects: parsed?.projects?.length || 0,
  certifications: parsed?.certifications?.length || 0,
  achievements: parsed?.achievements?.length || 0,
});
