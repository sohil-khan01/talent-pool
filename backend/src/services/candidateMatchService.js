import { findSkills, findExperience } from './jdService.js';

// Scores one candidate against one job description. Pure rules, no AI key needed.
// Score = required-skill coverage (70%) + experience vs. the JD's asked years (30%).
// When the JD gives no years, skills count for 100%.

const norm = (s) => String(s || '').toLowerCase().replace(/\s+/g, ' ').trim();
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Whole-word search that also works for names like "c++", "node.js", "c#". */
const hasTerm = (haystack, term) => {
  const t = norm(term);
  if (!t) return false;
  return new RegExp(`(^|[^a-z0-9+#])${escapeRe(t)}($|[^a-z0-9+#])`, 'i').test(haystack);
};

/** "7.5 years" -> 7.5, "3-5 years" -> 3 (the lower bound is what is required), otherwise null. */
export const parseYears = (text) => {
  const m = String(text || '').match(/(\d+(?:\.\d+)?)/);
  return m ? Number(m[1]) : null;
};

const candidateCorpus = (c) =>
  norm([
    ...(c.skills || []), ...(c.softSkills || []), c.title, c.professionalSummary,
    ...(c.experience || []).flatMap((e) => [e.position, e.company, e.description, ...(e.achievements || [])]),
    ...(c.projects || []).flatMap((p) => [p.title, p.description, ...(p.technologies || [])]),
    ...(c.certifications || []).map((x) => (typeof x === 'string' ? x : x?.name)),
  ].join(' | '));

export const analyzeMatch = (candidate, jd) => {
  const required = [...new Set((jd.skills || []).map((s) => String(s).trim()).filter(Boolean))];
  if (!required.length) {
    throw Object.assign(new Error('This job description has no skills to compare against.'), { status: 400 });
  }
  const corpus = candidateCorpus(candidate);
  const listed = (candidate.skills || []).map(norm);
  const matched = [];
  const missing = [];
  const onlyMentioned = [];
  for (const skill of required) {
    if (listed.includes(norm(skill))) matched.push(skill);
    else if (hasTerm(corpus, skill)) { matched.push(skill); onlyMentioned.push(skill); }
    else missing.push(skill);
  }
  const skillRatio = matched.length / required.length;

  const neededYears = parseYears(jd.experience);
  const haveYears = parseYears(candidate.totalExperience);
  let experienceRatio = null;
  if (neededYears !== null && neededYears > 0) experienceRatio = Math.min(1, (haveYears || 0) / neededYears);

  const score = Math.round((experienceRatio === null ? skillRatio : skillRatio * 0.7 + experienceRatio * 0.3) * 100);

  const strengths = [];
  const concerns = [];
  const recommendations = [];
  if (matched.length) strengths.push(`Has ${matched.length} of ${required.length} required skills: ${matched.join(', ')}`);
  if (experienceRatio !== null && experienceRatio >= 1) strengths.push(`Experience (${candidate.totalExperience}) meets the ${jd.experience} asked`);
  if ((candidate.certifications || []).length) strengths.push(`${candidate.certifications.length} certification(s) listed`);
  if (missing.length) concerns.push(`Missing required skills: ${missing.join(', ')}`);
  if (experienceRatio !== null && experienceRatio < 1) {
    concerns.push(haveYears === null
      ? `Experience is not stated on the resume (JD asks ${jd.experience})`
      : `Experience (${candidate.totalExperience}) is below the ${jd.experience} asked`);
  }
  if (!(candidate.skills || []).length) concerns.push('No skills were found on the resume');
  if (onlyMentioned.length) recommendations.push(`Confirm hands-on depth in ${onlyMentioned.join(', ')} (mentioned in projects or experience, not in the skills list)`);
  if (missing.length) recommendations.push(`Ask about ${missing.slice(0, 3).join(', ')} in the interview, or check for related experience`);
  if (score >= 75) recommendations.push('Strong match: move to the online test or interview');
  else if (score >= 50) recommendations.push('Partial match: review the resume before shortlisting');
  else recommendations.push('Weak match for this role: consider other openings');

  return { matchScore: score, matchedSkills: matched, missingSkills: missing, strengths, concerns, recommendations };
};

// ── matching a candidate against free JD text (Talent Radar, Uploaded JDs, Resume Customizer) ──

const STOP = new Set(('the and for with you our are will have has not but all any can able good strong great work team role job '
  + 'looking required requirements responsibilities experience years year skills knowledge ability candidate company position '
  + 'must should plus etc using use used based working understanding preferred excellent communication').split(' '));

/** Skills and years asked for in a job description text. Falls back to its distinctive words when no known technology is named. */
export const requirementsFromText = (text) => {
  const raw = String(text || '');
  let skills = findSkills(raw);
  if (skills.length === 0) {
    const words = raw.match(/[A-Za-z][A-Za-z0-9+#.]{2,24}/g) || [];
    skills = [...new Set(words.map((w) => w.toLowerCase()).filter((w) => !STOP.has(w)))].slice(0, 25);
  }
  return { skills, experience: findExperience(raw) };
};

const fitLabel = (haveYears, neededYears) => {
  if (!neededYears) return undefined;
  const ratio = (haveYears || 0) / neededYears;
  return ratio >= 1 ? 'strong' : ratio >= 0.6 ? 'partial' : 'weak';
};

/** The row the candidate search screens show for one candidate. */
export const toMatchRow = (candidate, requirements) => {
  const id = String(candidate._id);
  const years = parseYears(candidate.totalExperience);
  const needed = parseYears(requirements.experience);
  let match = { matchScore: 0, matchedSkills: [], missingSkills: requirements.skills || [] };
  if ((requirements.skills || []).length) match = analyzeMatch(candidate, requirements);
  return {
    id,
    candidateId: id,
    name: candidate.name,
    email: candidate.email,
    title: candidate.title || candidate.experience?.[0]?.position || '',
    summary: String(candidate.professionalSummary || '').slice(0, 220),
    skills: candidate.skills || [],
    score: match.matchScore,
    matchedSkills: match.matchedSkills,
    missingSkills: match.missingSkills,
    experienceMatch: fitLabel(years, needed),
    totalExperienceYears: years ?? undefined,
    source: candidate.source,
  };
};
