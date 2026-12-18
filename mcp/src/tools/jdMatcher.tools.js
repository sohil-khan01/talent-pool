import { z } from 'zod';
import { defineTool } from './define.js';
import { dateRangeShape, objectId, rangeCheck, text } from '../utils/schemas.js';
import { badInput } from '../utils/errors.js';
import { UntrustedText, cleanText } from '../utils/sanitize.js';
import { aggregate, countDocs, findMany, pageInfo } from '../utils/db.js';
import { dateCondition } from '../utils/time.js';
import { HiringPipeline, JobDescription } from '../models.js';
import { containsRe, loadCandidate, skillRe } from '../services/candidates.js';
import { MATCH_LIMITS, MATCH_METHOD, comparison, loadJd, matchCandidates, resolveJd, toJdSummary, JD_PROJECTION } from '../services/jd.js';

const P = 'jd:read';
const NOTE_OPEN = 'The app has no open/closed flag on job descriptions. "Open" here means a job description that was processed successfully (status SUCCESS) and is not marked FAILED/PENDING.';
const jobRef = { jobId: objectId.optional(), jobTitle: text(150).optional().describe('Job title text; must match exactly one job') };

export const jdTools = [
  defineTool({
    name: 'get_job_descriptions', title: 'Job descriptions', permission: P, paginated: true,
    description: 'List job descriptions with optional title, skill, status and date filters.',
    input: { title: text(100).optional(), skill: text(60).optional(), status: z.enum(['SUCCESS', 'FAILED', 'PENDING']).optional(), ...dateRangeShape },
    handler: async (a) => {
      if (!rangeCheck(a.fromDate, a.toDate)) throw badInput('fromDate must not be after toDate');
      const f = {};
      if (a.title) f.title = containsRe(a.title);
      if (a.skill) f.skills = skillRe(a.skill);
      if (a.status) f.status = a.status;
      const d = dateCondition(a.fromDate, a.toDate); if (d) f.createdAt = d;
      const total = await countDocs(JobDescription, f);
      const rows = await findMany(JobDescription, f, { projection: JD_PROJECTION, sort: { createdAt: -1, _id: -1 }, skip: (a.page - 1) * a.limit, limit: a.limit });
      return { message: `${total} job description(s) found`, data: { jobs: rows.map(toJdSummary) }, pagination: pageInfo(a.page, a.limit, total) };
    },
  }),

  defineTool({
    name: 'get_job_description_details', title: 'Job description details', permission: P, input: { jobId: objectId },
    description: 'One job description: title, required skills, experience and the (untrusted) description text.',
    handler: async ({ jobId }) => {
      const jd = await loadJd(jobId, { ...JD_PROJECTION, optimizedDescription: 1, originalDescription: 1 });
      const t = new UntrustedText();
      return { message: 'Job description retrieved successfully', data: { ...toJdSummary(jd), description: t.add(jd.optimizedDescription || jd.originalDescription, 3000) }, meta: t.meta() };
    },
  }),

  defineTool({
    name: 'get_open_job_positions', title: 'Open job positions', permission: P, paginated: true,
    description: 'Job positions currently treated as open, with how many candidates are in each pipeline. Optional title filter (e.g. "MERN").',
    input: { title: text(100).optional() },
    handler: async (a) => {
      const f = { status: 'SUCCESS', ...(a.title ? { title: containsRe(a.title) } : {}) };
      const total = await countDocs(JobDescription, f);
      const jobs = await findMany(JobDescription, f, { projection: JD_PROJECTION, sort: { createdAt: -1, _id: -1 }, skip: (a.page - 1) * a.limit, limit: a.limit });
      const counts = await aggregate(HiringPipeline, [{ $match: { jobId: { $in: jobs.map((j) => j._id) } } }, { $group: { _id: '$jobId', n: { $sum: 1 } } }]);
      const by = new Map(counts.map((c) => [String(c._id), c.n]));
      return { message: `${total} open position(s)`, data: { positions: jobs.map((j) => ({ ...toJdSummary(j), candidatesInPipeline: by.get(String(j._id)) || 0 })) }, pagination: pageInfo(a.page, a.limit, total), notes: [NOTE_OPEN] };
    },
  }),

  defineTool({
    name: 'get_jd_match_results', title: 'Candidates matching a job description', permission: P, paginated: true,
    description: 'Candidates ranked by how well their documented skills and experience match a job description (e.g. "meets Java and Spring Boot requirements"). Returns the app\'s rule-based score with methodology.',
    input: { ...jobRef, minScore: z.number().int().min(0).max(100).default(0), requireAllSkills: z.boolean().default(false).describe('Only candidates with no missing required skill') },
    handler: async (a) => {
      const jd = await resolveJd(a);
      const { rows, evaluated } = await matchCandidates(jd, { minScore: a.minScore });
      const filtered = a.requireAllSkills ? rows.filter((x) => x.r.missingSkills.length === 0) : rows;
      const slice = filtered.slice((a.page - 1) * a.limit, a.page * a.limit);
      return {
        message: `${filtered.length} candidate(s) match "${cleanText(jd.title, 100)}"`,
        data: { job: toJdSummary(jd), matches: slice.map(({ c, r }) => ({ candidateId: String(c._id), name: cleanText(c.name, 120), currentDesignation: cleanText(c.title, 120) || null, experience: cleanText(c.totalExperience, 40) || null, matchScore: r.matchScore, matchedSkills: r.matchedSkills, missingSkills: r.missingSkills })), candidatesEvaluated: evaluated },
        pagination: pageInfo(a.page, a.limit, filtered.length),
        notes: [`Methodology: ${MATCH_METHOD}`, `Limitations: ${MATCH_LIMITS}`, 'Only candidates sharing at least one required skill are evaluated (up to 500 most recent).'],
      };
    },
  }),

  defineTool({
    name: 'get_candidate_skill_comparison', title: 'Compare candidate to job', permission: P,
    description: 'Compare one candidate\'s documented skills and experience with a job description: matched skills, missing skills, score, strengths and concerns.',
    input: { candidateId: objectId, ...jobRef },
    handler: async (a) => {
      const [c, jd] = [await loadCandidate(a.candidateId), await resolveJd(a)];
      return { message: 'Comparison completed', data: { candidate: { candidateId: String(c._id), name: cleanText(c.name, 120), totalExperience: cleanText(c.totalExperience, 40) || null }, job: toJdSummary(jd), ...comparison(c, jd) }, notes: [`Methodology: ${MATCH_METHOD}`, `Limitations: ${MATCH_LIMITS}`] };
    },
  }),

  defineTool({
    name: 'get_candidate_skill_gaps', title: 'Candidate skill gaps for a job', permission: P,
    description: 'Required skills of a job that a candidate does not document (missing technical skills).',
    input: { candidateId: objectId, ...jobRef },
    handler: async (a) => {
      const [c, jd] = [await loadCandidate(a.candidateId), await resolveJd(a)];
      const r = comparison(c, jd);
      return { message: r.missingSkills.length ? `${r.missingSkills.length} required skill(s) not documented` : 'No required skills are missing', data: { candidateId: String(c._id), name: cleanText(c.name, 120), job: { jobId: String(jd._id), title: cleanText(jd.title, 150) }, missingSkills: r.missingSkills, matchedSkills: r.matchedSkills, requiredSkillCount: (jd.skills || []).length }, notes: [`Limitations: ${MATCH_LIMITS}`] };
    },
  }),

  defineTool({
    name: 'get_job_matching_statistics', title: 'Job matching statistics', permission: P,
    description: 'Job description counts by status and, for each job, how many candidates sit in its pipeline and their average stored pipeline score.',
    handler: async () => {
      const [byStatus, perJob] = await Promise.all([
        aggregate(JobDescription, [{ $group: { _id: '$status', count: { $sum: 1 } } }]),
        aggregate(HiringPipeline, [{ $group: { _id: '$jobId', candidates: { $sum: 1 }, avgScore: { $avg: '$score' } } }, { $sort: { candidates: -1 } }, { $limit: 50 }]),
      ]);
      const titles = new Map((await findMany(JobDescription, { _id: { $in: perJob.map((j) => j._id) } }, { projection: { title: 1 }, limit: 100 })).map((j) => [String(j._id), j.title]));
      return {
        message: 'Matching statistics retrieved',
        data: { jobsByStatus: Object.fromEntries(byStatus.map((s) => [s._id, s.count])), pipelinePerJob: perJob.map((j) => ({ jobId: String(j._id), title: cleanText(titles.get(String(j._id)), 150) || null, candidatesInPipeline: j.candidates, averageStoredScore: Math.round((j.avgScore || 0) * 10) / 10 })) },
        notes: ['averageStoredScore is the score saved on pipeline rows (0 when never set). Use get_jd_match_results for live scores.', `Methodology: ${MATCH_METHOD}`],
      };
    },
  }),
];

