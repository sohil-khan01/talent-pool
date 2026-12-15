/**
 * The AI features behind Talent Radar, JD Matcher, Resume Customizer, Messaging and Hiring Pipeline.
 * Every function returns a complete answer even when the AI is off: it then uses the rule-based fallback
 * and says so with parsedBy: 'rules' (plus aiNote with the reason).
 */
import { Candidate } from '../models/Candidate.js';
import { JobDescription } from '../models/JobDescription.js';
import { HiringPipeline } from '../models/HiringPipeline.js';
import { TestResult } from '../models/TestResult.js';
import { aiJson, hash, str, strList, profileForAi } from './aiService.js';
import { findSkills, findExperience } from './jdService.js';
import { parseYears, requirementsFromText, toMatchRow } from './candidateMatchService.js';

const fail = (status, message) => Object.assign(new Error(message), { status });
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const lower = (s) => String(s || '').toLowerCase();
const meta = (ai, used) => ({ parsedBy: used ? 'ai' : 'rules', ...(ai.ok ? (ai.cached ? { cached: true } : {}) : { aiNote: ai.reason }) });

/** Job description text and requirements from either a saved JD id or pasted text. */
export const resolveJd = async ({ jdId, jdText }) => {
  if (jdId) {
    const jd = await JobDescription.findById(jdId).lean();
    if (!jd) throw fail(404, 'Job description not found');
    const text = jd.optimizedDescription || jd.originalDescription || '';
    const fromText = requirementsFromText(text);
    return {
      id: String(jd._id), title: jd.title, text,
      skills: jd.skills?.length ? jd.skills : fromText.skills,
      experience: jd.experience || fromText.experience,
    };
  }
  const text = str(jdText, 20000);
  if (text.length < 20) throw fail(400, 'Please give a job description (at least a few lines)');
  const req = requirementsFromText(text);
  return { id: null, title: str(text.split(/\r?\n/).find((l) => l.trim()), 100), text, skills: req.skills, experience: req.experience };
};

const loadCandidate = async (id) => {
  const c = await Candidate.findById(id).lean();
  if (!c) throw fail(404, 'Candidate not found');
  return c;
};

// ═════════════════════ 1. Talent Radar: ask in plain language ═════════════════════
const ROLE_WORDS = ['developer', 'engineer', 'designer', 'analyst', 'manager', 'tester', 'qa', 'devops', 'architect', 'consultant', 'intern', 'fresher', 'lead', 'scientist', 'administrator'];

const interpretByRules = (q, locations) => {
  const years = findExperience(q);
  const lq = lower(q);
  const location = locations.find((l) => l && lq.includes(lower(l.split(',')[0]).trim())) || '';
  return {
    skills: findSkills(q),
    minYears: years ? parseYears(years) : null,
    location: location ? location.split(',')[0].trim() : '',
    titleKeywords: ROLE_WORDS.filter((w) => new RegExp(`\\b${w}s?\\b`, 'i').test(q)),
  };
};

const SEARCH_SYSTEM = `You turn a recruiter's search sentence into filters. Reply with ONE JSON object and nothing else:
{"skills": ["technical skills asked for, canonical spelling e.g. React, Node.js, MongoDB"], "minYears": number or null, "location": "city or empty", "titleKeywords": ["role words like developer, designer, tester"]}
Never invent anything that is not in the sentence.`;

export const smartSearch = async (query, limit = 20) => {
  const q = str(query, 400);
  if (q.length < 3) throw fail(400, 'Please type what kind of candidate you are looking for');
  const candidates = await Candidate.find().lean();
  const locations = [...new Set(candidates.map((c) => c.location).filter(Boolean))];
  let interpreted = interpretByRules(q, locations);

  const ai = await aiJson({ system: SEARCH_SYSTEM, user: q, cacheKey: `search:${lower(q)}` });
  if (ai.ok) {
    const d = ai.data;
    const skills = strList(d.skills, 15, 40);
    interpreted = {
      skills: skills.length ? skills : interpreted.skills,
      minYears: Number.isFinite(Number(d.minYears)) && d.minYears !== null ? Number(d.minYears) : interpreted.minYears,
      location: str(d.location, 60) || interpreted.location,
      titleKeywords: strList(d.titleKeywords, 5, 30).map(lower).length ? strList(d.titleKeywords, 5, 30).map(lower) : interpreted.titleKeywords,
    };
  }
  let skills = interpreted.skills;
  if (!skills.length) skills = requirementsFromText(q).skills.filter((w) => !ROLE_WORDS.includes(w) && w !== lower(interpreted.location));
  if (!skills.length && !interpreted.titleKeywords.length) {
    return { query: q, interpreted, candidates: [], total: 0, ...meta(ai, ai.ok), hint: 'Mention a skill, role or experience, e.g. "React developer with 3 years".' };
  }
  const requirements = { skills, experience: interpreted.minYears ? `${interpreted.minYears}+ years` : '' };

  const rows = candidates.map((c) => {
    const row = skills.length ? toMatchRow(c, requirements) : { ...toMatchRow(c, { skills: ['x'], experience: '' }), score: 40, matchedSkills: [], missingSkills: [] };
    const roleText = lower([c.title, ...(c.experience || []).map((e) => e.position)].join(' '));
    const roleHit = interpreted.titleKeywords.some((w) => roleText.includes(w));
    let score = row.score + (roleHit ? 8 : 0);
    const locationMatch = interpreted.location ? lower(c.location).includes(lower(interpreted.location)) : null;
    if (locationMatch === false) score = Math.round(score * 0.7);
    score = clamp(score, 0, 100);
    const bits = [];
    if (row.matchedSkills.length) bits.push(`Knows ${row.matchedSkills.slice(0, 4).join(', ')}`);
    if (row.totalExperienceYears) bits.push(`${row.totalExperienceYears} yrs experience`);
    if (locationMatch) bits.push(`based in ${c.location}`);
    if (roleHit) bits.push('role matches');
    return { ...row, score, locationMatch, reason: bits.join(' · ') || 'Weak match' };
  }).filter((r) => r.score >= 15).sort((a, b) => b.score - a.score).slice(0, clamp(limit, 1, 50));

  return { query: q, interpreted: { ...interpreted, skills }, candidates: rows, total: rows.length, ...meta(ai, ai.ok) };
};

// ═════════════════════ 2. Explain one match ═════════════════════
const VERDICTS = ['Strong fit', 'Good fit', 'Partial fit', 'Weak fit'];
// The AI may judge a little differently from the numbers, but never by more than one step
const saneVerdict = (aiVerdict, ruleVerdict) => {
  const a = VERDICTS.indexOf(aiVerdict);
  const r = VERDICTS.indexOf(ruleVerdict);
  return a < 0 ? ruleVerdict : VERDICTS[clamp(a, r - 1, r + 1)];
};
const verdictFor = (score) => (score >= 75 ? VERDICTS[0] : score >= 55 ? VERDICTS[1] : score >= 35 ? VERDICTS[2] : VERDICTS[3]);

const EXPLAIN_SYSTEM = `You help a recruiter judge one candidate for one job. Use ONLY facts present in the candidate profile and job description. Reply with ONE JSON object:
{"verdict": "Strong fit" | "Good fit" | "Partial fit" | "Weak fit", "headline": "one sentence", "strengths": ["max 4 short points"], "gaps": ["max 4 short points"], "interviewFocus": ["max 3 questions to ask this candidate"]}`;

export const explainMatch = async (candidateId, jdRef) => {
  const [c, jd] = [await loadCandidate(candidateId), await resolveJd(jdRef)];
  const row = toMatchRow(c, { skills: jd.skills, experience: jd.experience });
  const fallback = () => ({
    verdict: verdictFor(row.score),
    headline: `${c.name} matches ${row.matchedSkills.length} of ${jd.skills.length} required skills.`,
    strengths: [
      ...(row.matchedSkills.length ? [`Has ${row.matchedSkills.slice(0, 5).join(', ')}`] : []),
      ...(row.experienceMatch === 'strong' ? [`Experience (${c.totalExperience}) meets the ${jd.experience} asked`] : []),
      ...((c.certifications || []).length ? [`${c.certifications.length} certification(s)`] : []),
    ].slice(0, 4),
    gaps: [
      ...(row.missingSkills.length ? [`No evidence of ${row.missingSkills.slice(0, 5).join(', ')}`] : []),
      ...(row.experienceMatch === 'weak' || row.experienceMatch === 'partial' ? [`Experience (${c.totalExperience || 'not stated'}) is below ${jd.experience}`] : []),
    ].slice(0, 4),
    interviewFocus: row.missingSkills.slice(0, 3).map((s) => `Have you worked with ${s}? Describe a real example.`),
  });
  const ai = await aiJson({
    system: EXPLAIN_SYSTEM,
    user: `JOB DESCRIPTION:\n${jd.text.slice(0, 3500)}\n\nCANDIDATE PROFILE:\n${JSON.stringify(profileForAi(c))}`,
    cacheKey: `explain:${c._id}:${+new Date(c.updatedAt)}:${hash(jd.text)}`,
  });
  let out = fallback();
  if (ai.ok) {
    const d = ai.data;
    out = {
      verdict: saneVerdict(d.verdict, out.verdict),
      headline: str(d.headline, 240) || out.headline,
      strengths: strList(d.strengths, 4, 200).length ? strList(d.strengths, 4, 200) : out.strengths,
      gaps: strList(d.gaps, 4, 200),
      interviewFocus: strList(d.interviewFocus, 3, 240).length ? strList(d.interviewFocus, 3, 240) : out.interviewFocus,
    };
  }
  return {
    candidateId: String(c._id), candidateName: c.name, jobTitle: jd.title, score: row.score,
    matchedSkills: row.matchedSkills, missingSkills: row.missingSkills, experienceMatch: row.experienceMatch,
    ...out, ...meta(ai, ai.ok),
  };
};

// ═════════════════════ 3. Compare 2–3 candidates ═════════════════════
const COMPARE_SYSTEM = `You help a recruiter choose between candidates (labelled A, B, C) for one job. Use ONLY the facts given. Reply with ONE JSON object:
{"best": "A" | "B" | "C", "ranking": [{"label": "A", "reason": "one sentence"}], "recommendation": "2 sentences", "tradeoffs": ["max 3 short points"]}
Every label given must appear exactly once in ranking, best first.`;

export const compareCandidates = async (candidateIds, jdRef) => {
  const ids = [...new Set(candidateIds || [])];
  if (ids.length < 2 || ids.length > 3) throw fail(400, 'Choose 2 or 3 candidates to compare');
  const jd = await resolveJd(jdRef);
  const people = [];
  for (const id of ids) people.push(await loadCandidate(id));
  const labels = ['A', 'B', 'C'];
  const rows = people.map((c, i) => ({ label: labels[i], c, row: toMatchRow(c, { skills: jd.skills, experience: jd.experience }) }));
  const byScore = [...rows].sort((a, b) => b.row.score - a.row.score);
  let ranking = byScore.map((r) => ({ label: r.label, reason: `${r.row.score}% match: ${r.row.matchedSkills.length} of ${jd.skills.length} required skills${r.row.totalExperienceYears ? `, ${r.row.totalExperienceYears} yrs` : ''}` }));
  let recommendation = `${byScore[0].c.name} is the closest match on skills and experience.`;
  let tradeoffs = byScore.slice(1).map((r) => `${r.c.name} lacks ${r.row.missingSkills.slice(0, 3).join(', ') || 'nothing major'}`);

  const ai = await aiJson({
    system: COMPARE_SYSTEM,
    user: `JOB DESCRIPTION:\n${jd.text.slice(0, 2500)}\n\n${rows.map((r) => `CANDIDATE ${r.label}: ${JSON.stringify(profileForAi(r.c))}`).join('\n')}`,
    cacheKey: `compare:${rows.map((r) => `${r.c._id}:${+new Date(r.c.updatedAt)}`).join(',')}:${hash(jd.text)}`,
  });
  let usedAi = false;
  if (ai.ok && Array.isArray(ai.data.ranking)) {
    const seen = new Set(); const cleaned = [];
    for (const r of ai.data.ranking) { const l = String(r?.label || '').toUpperCase(); if (rows.some((x) => x.label === l) && !seen.has(l)) { seen.add(l); cleaned.push({ label: l, reason: str(r.reason, 240) }); } }
    for (const r of byScore) if (!seen.has(r.label)) cleaned.push({ label: r.label, reason: ranking.find((x) => x.label === r.label).reason });
    ranking = cleaned; usedAi = true;
    recommendation = str(ai.data.recommendation, 500) || recommendation;
    tradeoffs = strList(ai.data.tradeoffs, 3, 240).length ? strList(ai.data.tradeoffs, 3, 240) : tradeoffs;
  }
  return {
    jobTitle: jd.title,
    candidates: ranking.map((r, i) => {
      const x = rows.find((y) => y.label === r.label);
      return { rank: i + 1, label: r.label, candidateId: String(x.c._id), name: x.c.name, title: x.c.title || '', score: x.row.score, matchedSkills: x.row.matchedSkills, missingSkills: x.row.missingSkills, totalExperienceYears: x.row.totalExperienceYears, reason: r.reason };
    }),
    recommendation, tradeoffs, ...meta(ai, usedAi),
  };
};

// ═════════════════════ 4. JD Matcher: understand a job description ═════════════════════
const SENIORITY = ['Intern', 'Junior', 'Mid-level', 'Senior', 'Lead'];
const JD_SYSTEM = `You are a recruiting expert. Analyse the job description. Use only what it says. Reply with ONE JSON object:
{"summary": "2 sentences", "seniority": "Intern" | "Junior" | "Mid-level" | "Senior" | "Lead", "mustHave": ["skills clearly required"], "niceToHave": ["skills marked as plus/preferred/bonus"], "interviewQuestions": ["6 practical questions for this role"], "clarityIssues": ["problems a candidate would notice: vague duties, missing experience, unrealistic asks, biased wording"]}`;

const seniorityFromYears = (years, title) => {
  const t = lower(title);
  if (/\b(lead|principal|head|architect)\b/.test(t)) return 'Lead';
  if (/\bsenior|sr\.?\b/.test(t)) return 'Senior';
  if (/\bintern|trainee|fresher\b/.test(t)) return 'Intern';
  if (years == null) return 'Mid-level';
  return years < 1 ? 'Intern' : years < 3 ? 'Junior' : years < 5 ? 'Mid-level' : years < 8 ? 'Senior' : 'Lead';
};

export const analyzeJd = async (jdRef) => {
  const jd = await resolveJd(jdRef);
  const lines = jd.text.split(/(?<=[.!?])\s+|\r?\n+/);   // sentence by sentence, so "React is a plus." does not make the whole paragraph optional
  const niceLines = lines.filter((l) => /\b(plus|nice to have|preferred|bonus|good to have|desirable|advantage)\b/i.test(l));
  const niceFound = new Set(findSkills(niceLines.join('\n')));
  const known = jd.skills.length ? jd.skills : findSkills(jd.text);
  const years = parseYears(jd.experience);
  const ruleMust = known.filter((s) => !niceFound.has(s));
  const ruleNice = known.filter((s) => niceFound.has(s));
  const issues = [];
  if (jd.text.length < 400) issues.push('The description is very short, so candidates will not know what the role really involves.');
  if (!jd.experience) issues.push('No experience level is stated.');
  if (!known.length) issues.push('No specific technical skills are named.');
  if (/\b(rockstar|ninja|guru|wizard)\b/i.test(jd.text)) issues.push('Words like "rockstar" or "ninja" put off good candidates; describe the real duties instead.');
  if (/\b(young|energetic male|female only|male only|native speaker)\b/i.test(jd.text)) issues.push('Some wording may exclude people; ask for skills, not personal traits.');
  if (!/\b(responsibilit|you will|duties|role)\b/i.test(jd.text)) issues.push('Day-to-day responsibilities are not described.');
  let out = {
    summary: `${jd.title || 'This role'} needs ${ruleMust.slice(0, 4).join(', ') || 'the skills listed'}${jd.experience ? ` and ${jd.experience} of experience` : ''}.`,
    seniority: seniorityFromYears(years, jd.title),
    mustHave: ruleMust, niceToHave: ruleNice,
    interviewQuestions: [
      ...ruleMust.slice(0, 5).map((s) => `Tell us about a real project where you used ${s}. What problem did it solve?`),
      'How do you debug a problem in production that you cannot reproduce locally?',
    ].slice(0, 6),
    clarityIssues: issues,
  };
  const ai = await aiJson({ system: JD_SYSTEM, user: jd.text.slice(0, 6000), cacheKey: `jd:${hash(jd.text)}` });
  if (ai.ok) {
    const d = ai.data;
    out = {
      summary: str(d.summary, 500) || out.summary,
      seniority: SENIORITY.includes(d.seniority) ? d.seniority : out.seniority,
      mustHave: strList(d.mustHave, 15, 60).length ? strList(d.mustHave, 15, 60) : out.mustHave,
      niceToHave: strList(d.niceToHave, 10, 60),
      interviewQuestions: strList(d.interviewQuestions, 8, 260).length ? strList(d.interviewQuestions, 8, 260) : out.interviewQuestions,
      clarityIssues: strList(d.clarityIssues, 6, 260),
    };
  }
  return { jobId: jd.id, title: jd.title, experience: jd.experience, ...out, ...meta(ai, ai.ok) };
};

// ═════════════════════ 5. Resume Customizer: tailor without inventing ═════════════════════
const TAILOR_SYSTEM = `You tailor an existing resume to a job description. You may only REWORD and REORDER what the candidate already has. Never add a skill, employer, number, tool or achievement that is not in the profile. Reply with ONE JSON object:
{"headline": "professional title line", "summary": "3 sentences, first person omitted", "experience": [{"highlights": ["max 4 bullets, each rewritten from that role's own highlights, starting with a verb"]}], "skillsOrder": ["the candidate's own skills, most relevant to the job first"]}
"experience" must have exactly as many entries as the profile, in the same order.`;

const corpusOf = (headline, summary, experience, skills) =>
  lower([headline, summary, ...skills, ...experience.flatMap((e) => [e.position, e.company, ...(e.bullets || [])])].join(' | '));

const atsOf = (keywords, text) => {
  const hit = (k) => new RegExp(`(^|[^a-z0-9+#])${lower(k).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^a-z0-9+#])`).test(text);
  const matched = keywords.filter(hit);
  return { score: keywords.length ? Math.round((matched.length / keywords.length) * 100) : 0, matched, missing: keywords.filter((k) => !matched.includes(k)) };
};

export const tailorResume = async (candidateId, jdRef) => {
  const c = await loadCandidate(candidateId);
  const jd = await resolveJd(jdRef);
  const keywords = jd.skills.slice(0, 25);
  const original = {
    headline: c.title || '',
    summary: c.professionalSummary || '',
    experience: (c.experience || []).map((e) => ({ company: e.company, position: e.position, duration: e.duration, bullets: [e.description, ...(e.achievements || [])].filter(Boolean).map((b) => str(b, 300)) })),
    skills: c.skills || [],
  };
  const before = atsOf(keywords, corpusOf(original.headline, original.summary, original.experience, original.skills));

  // rule-based version: same facts, JD-relevant skills and bullets first
  const mentions = (txt) => keywords.filter((k) => lower(txt).includes(lower(k))).length;
  const skillsFirst = [...original.skills].sort((a, b) => Number(keywords.some((k) => lower(k) === lower(b))) - Number(keywords.some((k) => lower(k) === lower(a))));
  const topSkills = skillsFirst.slice(0, 4).join(', ');
  let tailored = {
    headline: original.headline || (c.experience?.[0]?.position || ''),
    summary: original.summary || `${original.headline || 'Professional'}${c.totalExperience ? ` with ${c.totalExperience} of experience` : ''}${topSkills ? `, skilled in ${topSkills}` : ''}.`,
    experience: original.experience.map((e) => ({ ...e, bullets: [...e.bullets].sort((x, y) => mentions(y) - mentions(x)).slice(0, 5) })),
    skills: skillsFirst,
  };

  const ai = await aiJson({
    system: TAILOR_SYSTEM,
    user: `JOB DESCRIPTION:\n${jd.text.slice(0, 3000)}\n\nCANDIDATE PROFILE:\n${JSON.stringify(profileForAi(c))}`,
    cacheKey: `tailor:${c._id}:${+new Date(c.updatedAt)}:${hash(jd.text)}`,
  });
  let usedAi = false;
  if (ai.ok) {
    const d = ai.data;
    const own = new Map((c.skills || []).map((s) => [lower(s), s]));
    const ordered = [];
    for (const s of strList(d.skillsOrder, 60, 60)) { const real = own.get(lower(s)); if (real && !ordered.includes(real)) ordered.push(real); }   // only skills the candidate really has
    for (const s of c.skills || []) if (!ordered.includes(s)) ordered.push(s);
    const aiExp = Array.isArray(d.experience) ? d.experience : [];
    tailored = {
      headline: str(d.headline, 120) || tailored.headline,
      summary: str(d.summary, 700) || tailored.summary,
      experience: original.experience.map((e, i) => {
        const bullets = strList(aiExp[i]?.highlights, 4, 260);
        return { ...e, bullets: bullets.length ? bullets : tailored.experience[i].bullets };
      }),
      skills: ordered,
    };
    usedAi = true;
  }
  const after = atsOf(keywords, corpusOf(tailored.headline, tailored.summary, tailored.experience, tailored.skills));
  return {
    candidateId: String(c._id), candidateName: c.name, jobTitle: jd.title, keywords,
    original, tailored,
    ats: { before: before.score, after: after.score, matched: after.matched, missingFromResume: after.missing },
    note: after.missing.length ? 'Keywords in "missingFromResume" are not in this candidate\'s resume. They are not added, because the resume must stay truthful.' : '',
    ...meta(ai, usedAi),
  };
};

// ═════════════════════ 6. Messaging: draft an email ═════════════════════
const TONES = ['friendly', 'formal', 'concise'];
const EMAIL_SYSTEM = `You write short recruiting emails. Reply with ONE JSON object:
{"subjects": ["3 different subject lines"], "body": "plain text email"}
Rules: start with "Hi {{name}}," (keep {{name}} exactly), 80-140 words, one clear next step, end with "Regards,\\nTalent Pool Team". Do NOT invent dates, times, durations, links, salary or company facts; where HR must fill something write it in [square brackets].`;

const EMAIL_TEMPLATES = [
  { re: /reject|not (selected|shortlist)|regret|unfortunately/i, subjects: ['Update on your application', 'Your application status', 'Thank you for applying'], body: 'Thank you for the time you spent applying and interviewing with us. After careful review we will not be moving forward with your application at this time. We were glad to learn about your work and will keep your profile for future openings.' },
  { re: /offer|selected|congrat|welcome aboard/i, subjects: ['Congratulations, we would like to make you an offer', 'Your offer from Talent Pool', 'Good news about your application'], body: 'We are pleased to let you know that you have been selected for the role of [role]. We will share the offer details shortly. Please reply to confirm that you are still interested and tell us the earliest date you can join.' },
  { re: /test|assessment|exam|quiz/i, subjects: ['Your online assessment', 'Next step: online test', 'Please complete your online test'], body: 'As the next step in your application, please complete a short online assessment. Use a laptop with a stable internet connection and keep about [duration] free. Reply to this email if you face any problem before the test.' },
  { re: /interview|call|meet|schedule/i, subjects: ['Interview invitation', 'Let us talk about the [role] role', 'Invitation to interview'], body: 'We liked your profile and would like to invite you to an interview for the [role] role. Please reply with a time that suits you on [date], and we will confirm the slot.' },
  { re: /follow|remind|pending|update/i, subjects: ['Following up on your application', 'Quick reminder', 'Checking in'], body: 'This is a quick follow-up on your application. We would love to hear back from you. Please reply to this email with an update, or let us know if your plans have changed.' },
  { re: /./, subjects: ['A message from Talent Pool', 'Regarding your application', 'Hello from the Talent Pool team'], body: 'We are writing about your application. Please reply to this email if you have any questions, and we will be happy to help.' },
];

export const draftEmail = async ({ instruction, tone = 'friendly', jobTitle = '' }) => {
  const ask = str(instruction, 500);
  if (ask.length < 4) throw fail(400, 'Tell the AI what the email is about, e.g. "invite for interview next week"');
  const t = TONES.includes(tone) ? tone : 'friendly';
  const tpl = EMAIL_TEMPLATES.find((x) => x.re.test(ask));
  const opener = t === 'formal' ? 'Dear {{name}},' : 'Hi {{name}},';
  const greet = t === 'friendly' ? 'Hope you are doing well. ' : '';
  const role = str(jobTitle, 80);
  const fill = (s) => (role ? s.replace(/\[role\]/g, role) : s);
  const fallback = {
    subjects: tpl.subjects.map(fill),
    body: `${opener}\n\n${greet}${fill(tpl.body)}\n\nRegards,\nTalent Pool Team`,
  };
  const ai = await aiJson({
    system: EMAIL_SYSTEM,
    user: `Write this email: ${ask}\nTone: ${t}.${role ? `\nJob title: ${role}` : ''}`,
    cacheKey: `email:${lower(ask)}:${t}:${lower(role)}`,
  });
  let out = fallback;
  if (ai.ok) {
    const subjects = strList(ai.data.subjects, 3, 120);
    let body = String(ai.data.body || '').trim().slice(0, 2500);
    if (body && !/\{\{\s*name\s*\}\}/i.test(body)) body = `${opener}\n\n${body}`;
    if (body.length > 40) out = { subjects: subjects.length ? subjects : fallback.subjects, body };
  }
  return { ...out, tone: t, ...meta(ai, ai.ok && out !== fallback) };
};

// ═════════════════════ 7. Hiring Pipeline ═════════════════════
const STAGES = ['applied', 'screening', 'online_test', 'interview', 'selected', 'rejected'];
const STAGE_LABEL = { applied: 'Applied', screening: 'Screening', online_test: 'Online Test', interview: 'Interview', selected: 'Selected', rejected: 'Rejected' };
const DAY = 86_400_000;

/** Funnel numbers, bottleneck and candidates who have waited too long. Rule-based, instant, no tokens. */
export const pipelineHealth = async (jobId) => {
  const jd = await JobDescription.findById(jobId).lean();
  if (!jd) throw fail(404, 'Job description not found');
  const entries = await HiringPipeline.find({ jobId }).lean();
  const people = new Map((await Candidate.find({ _id: { $in: entries.map((e) => e.candidateId) } }).select('name title').lean()).map((c) => [String(c._id), c]));
  const counts = Object.fromEntries(STAGES.map((s) => [s, 0]));
  const now = Date.now();
  const stuck = [];
  for (const e of entries) {
    if (!people.has(String(e.candidateId))) continue;
    counts[e.stage] = (counts[e.stage] || 0) + 1;
    const days = Math.floor((now - +new Date(e.movedAt || e.updatedAt || now)) / DAY);
    if (!['selected', 'rejected'].includes(e.stage) && days >= 7) stuck.push({ candidateId: String(e.candidateId), name: people.get(String(e.candidateId)).name, stage: e.stage, stageLabel: STAGE_LABEL[e.stage], days });
  }
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const active = STAGES.filter((s) => !['selected', 'rejected'].includes(s));
  const bottleneck = total ? active.reduce((best, s) => (counts[s] > counts[best] ? s : best), active[0]) : null;
  const suggestions = [];
  if (!total) suggestions.push('No candidates are in this pipeline yet.');
  else {
    if (counts[bottleneck] > 0 && counts[bottleneck] >= total * 0.5) suggestions.push(`${counts[bottleneck]} of ${total} candidates are waiting in ${STAGE_LABEL[bottleneck]}. Move them forward or close them.`);
    if (stuck.length) suggestions.push(`${stuck.length} candidate(s) have not moved for 7+ days. Follow up or update their stage.`);
    if (counts.interview > 0 && counts.selected === 0) suggestions.push('Candidates are interviewing but nobody is selected yet. Decide on the interview feedback.');
    if (!suggestions.length) suggestions.push('The pipeline is moving well. No action needed.');
  }
  return {
    jobId: String(jd._id), jobTitle: jd.title, total, counts,
    stages: STAGES.map((s) => ({ stage: s, label: STAGE_LABEL[s], count: counts[s] })),
    selectionRate: total ? Math.round((counts.selected / total) * 100) : 0,
    bottleneck: bottleneck ? { stage: bottleneck, label: STAGE_LABEL[bottleneck], count: counts[bottleneck] } : null,
    stuck: stuck.sort((a, b) => b.days - a.days).slice(0, 10), suggestions,
  };
};

const INSIGHT_SYSTEM = `You advise a recruiter about one candidate in a hiring pipeline. Use only the facts given. Reply with ONE JSON object:
{"summary": "2 sentences about this candidate for this job", "nextStep": "one concrete action for the recruiter", "risks": ["max 3 short points, empty if none"]}`;

const NEXT_STEP = {
  applied: 'Review the resume against the job description and move strong profiles to Screening.',
  screening: 'Hold a short screening call, then schedule the online test.',
  online_test: 'Check the test result; if it is a pass, schedule the interview.',
  interview: 'Collect interview feedback and decide: select or reject.',
  selected: 'Send the offer and confirm the joining date.',
  rejected: 'Send a polite rejection email and keep the profile for future roles.',
};

export const pipelineInsight = async (jobId, candidateId) => {
  const [jd, c, entry] = [await resolveJd({ jdId: jobId }), await loadCandidate(candidateId), await HiringPipeline.findOne({ jobId, candidateId }).lean()];
  if (!entry) throw fail(404, 'This candidate is not in this pipeline');
  const row = toMatchRow(c, { skills: jd.skills, experience: jd.experience });
  const test = await TestResult.findOne({ candidateId }).sort({ _id: -1 }).lean();
  const days = Math.floor((Date.now() - +new Date(entry.movedAt || entry.updatedAt || Date.now())) / DAY);
  const facts = { stage: STAGE_LABEL[entry.stage], daysInStage: days, matchScore: row.score, matchedSkills: row.matchedSkills, missingSkills: row.missingSkills, test: test ? { percentage: test.percentage, passed: test.passed } : null };
  const risks = [
    ...(row.missingSkills.length ? [`Missing ${row.missingSkills.slice(0, 3).join(', ')}`] : []),
    ...(test && !test.passed ? [`Failed the online test (${test.percentage}%)`] : []),
    ...(days >= 7 && !['selected', 'rejected'].includes(entry.stage) ? [`No movement for ${days} days`] : []),
  ].slice(0, 3);
  let out = {
    summary: `${c.name} is a ${row.score}% match for ${jd.title}${test ? ` and scored ${test.percentage}% in the online test` : ''}.`,
    nextStep: NEXT_STEP[entry.stage], risks,
  };
  const ai = await aiJson({
    system: INSIGHT_SYSTEM,
    user: `JOB: ${jd.title}\nPIPELINE FACTS: ${JSON.stringify(facts)}\nCANDIDATE: ${JSON.stringify(profileForAi(c))}`,
    cacheKey: `insight:${c._id}:${+new Date(c.updatedAt)}:${jd.id}:${entry.stage}:${test?._id || ''}`,
  });
  if (ai.ok) out = { summary: str(ai.data.summary, 400) || out.summary, nextStep: str(ai.data.nextStep, 300) || out.nextStep, risks: strList(ai.data.risks, 3, 200) };
  return { candidateId: String(c._id), candidateName: c.name, stage: entry.stage, stageLabel: STAGE_LABEL[entry.stage], daysInStage: days, matchScore: row.score, ...out, ...meta(ai, ai.ok) };
};
