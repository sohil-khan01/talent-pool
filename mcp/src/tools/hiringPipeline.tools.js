import { z } from 'zod';
import { defineTool } from './define.js';
import { dateRangeShape, objectId, PIPELINE_STAGES, rangeCheck } from '../utils/schemas.js';
import { badInput } from '../utils/errors.js';
import { Candidate, HiringPipeline, JobDescription } from '../models.js';
import { aggregate, countDocs, findMany, oid, pageInfo } from '../utils/db.js';
import { cleanText } from '../utils/sanitize.js';
import { dateCondition, dateString, periodRange } from '../utils/time.js';
import { listSchedules } from '../services/tests.js';
import { loadCandidate } from '../services/candidates.js';
import { loadJd } from '../services/jd.js';
import { stageCounts, summarizeStages, TERMINAL } from '../services/pipeline.js';

const P = 'pipeline:read';
const NOTE_STAGES = `Stages come from the HiringPipeline schema: ${PIPELINE_STAGES.join(' > ')}. There is no separate technical/HR interview stage or stage history; "interview" is one stage.`;
const NOTE_READONLY = 'Read-only: stages can only be changed in the website.';
const jobFilter = (jobId) => (jobId ? { jobId: oid(jobId) } : {});
const DAY = 86_400_000;

const entryRows = async (entries) => {
  const [cands, jobs] = await Promise.all([
    findMany(Candidate, { _id: { $in: [...new Set(entries.map((e) => String(e.candidateId)))] } }, { projection: { name: 1, title: 1 }, limit: 100 }),
    findMany(JobDescription, { _id: { $in: [...new Set(entries.map((e) => String(e.jobId)))] } }, { projection: { title: 1 }, limit: 100 }),
  ]);
  const cm = new Map(cands.map((c) => [String(c._id), c]));
  const jm = new Map(jobs.map((j) => [String(j._id), j]));
  return entries.map((e) => ({
    candidateId: String(e.candidateId), candidateName: cleanText(cm.get(String(e.candidateId))?.name, 120) || null, currentDesignation: cleanText(cm.get(String(e.candidateId))?.title, 120) || null,
    jobId: String(e.jobId), jobTitle: cleanText(jm.get(String(e.jobId))?.title, 150) || null, stage: e.stage, storedMatchScore: e.score || 0,
    movedToStageAt: e.movedAt, daysInStage: Math.floor((Date.now() - new Date(e.movedAt || e.createdAt).getTime()) / DAY),
  }));
};

export const pipelineTools = [
  defineTool({
    name: 'get_hiring_pipeline', title: 'Hiring pipeline', permission: P, input: { jobId: objectId.optional() },
    description: 'The recruitment pipeline: candidate count in every stage, overall or for one job.',
    handler: async ({ jobId }) => {
      if (jobId) await loadJd(jobId);
      const stages = await stageCounts(jobFilter(jobId));
      return { message: 'Pipeline retrieved successfully', data: { jobId: jobId || null, stages, ...summarizeStages(stages), chart: { type: 'bar', labels: stages.map((s) => s.stage), series: [{ name: 'Candidates', values: stages.map((s) => s.count) }] } }, notes: [NOTE_STAGES, NOTE_READONLY] };
    },
  }),

  defineTool({
    name: 'get_pipeline_summary', title: 'Pipeline summary', permission: P, input: {},
    description: 'Totals across all jobs: candidates in the pipeline, in progress, selected and rejected, plus the busiest jobs.',
    handler: async () => {
      const [stages, perJob] = await Promise.all([stageCounts(), aggregate(HiringPipeline, [{ $group: { _id: '$jobId', candidates: { $sum: 1 } } }, { $sort: { candidates: -1 } }, { $limit: 10 }])]);
      const jobs = await findMany(JobDescription, { _id: { $in: perJob.map((j) => j._id) } }, { projection: { title: 1 }, limit: 20 });
      const jm = new Map(jobs.map((j) => [String(j._id), j.title]));
      return { message: 'Pipeline summary retrieved', data: { ...summarizeStages(stages), stages, busiestJobs: perJob.map((j) => ({ jobId: String(j._id), title: cleanText(jm.get(String(j._id)), 150) || null, candidates: j.candidates })) }, notes: [NOTE_STAGES] };
    },
  }),

  defineTool({
    name: 'get_pipeline_stages', title: 'Pipeline stages', permission: P, input: {},
    description: 'The hiring stages configured in the application, in order, with the number of candidates in each.',
    handler: async () => ({ message: 'Stages retrieved', data: { stages: await stageCounts() }, notes: [NOTE_STAGES] }),
  }),

  defineTool({
    name: 'get_candidates_by_stage', title: 'Candidates by pipeline stage', permission: P, paginated: true,
    input: { stage: z.enum(PIPELINE_STAGES), jobId: objectId.optional(), minDaysInStage: z.number().int().min(0).max(3650).optional().describe('Only candidates waiting at least this many days') },
    description: 'Candidates currently in a pipeline stage (e.g. interview), optionally for one job.',
    handler: async (a) => {
      const f = { stage: a.stage, ...(a.jobId ? { jobId: a.jobId } : {}), ...(a.minDaysInStage ? { movedAt: { $lte: new Date(Date.now() - a.minDaysInStage * DAY) } } : {}) };
      const total = await countDocs(HiringPipeline, f);
      const entries = await findMany(HiringPipeline, f, { sort: { movedAt: 1, _id: 1 }, skip: (a.page - 1) * a.limit, limit: a.limit, projection: { jobId: 1, candidateId: 1, stage: 1, score: 1, movedAt: 1, createdAt: 1 } });
      return { message: `${total} candidate(s) in "${a.stage}"`, data: { candidates: await entryRows(entries) }, pagination: pageInfo(a.page, a.limit, total), notes: [NOTE_STAGES] };
    },
  }),

  defineTool({
    name: 'get_candidate_hiring_status', title: 'Candidate hiring status', permission: P, input: { candidateId: objectId },
    description: 'Where one candidate stands in each job pipeline, plus any assigned online test.',
    handler: async ({ candidateId }) => {
      const c = await loadCandidate(candidateId);
      const entries = await findMany(HiringPipeline, { candidateId }, { sort: { movedAt: -1 }, limit: 50, projection: { jobId: 1, candidateId: 1, stage: 1, score: 1, movedAt: 1, createdAt: 1 } });
      const tests = await listSchedules({ candidateId }, { page: 1, limit: 10 });
      return { message: entries.length ? 'Hiring status retrieved' : 'This candidate is not in any job pipeline', data: { candidateId: String(c._id), name: cleanText(c.name, 120), applications: await entryRows(entries), onlineTests: tests.items }, notes: [NOTE_STAGES] };
    },
  }),

  defineTool({
    name: 'get_interview_schedule', title: 'Interview / test schedule', permission: P, paginated: true,
    input: { ...dateRangeShape, candidateId: objectId.optional() },
    description: 'Upcoming and past scheduled sessions. In this app the only schedule is the online-test schedule (InterviewSchedule); there is no separate interviewer calendar.',
    handler: async (a) => {
      if (!rangeCheck(a.fromDate, a.toDate)) throw badInput('fromDate must not be after toDate');
      const { items, pagination } = await listSchedules(a, a, { testDate: 1, testTime: 1, _id: 1 });
      return { message: `${pagination.total} scheduled session(s)`, data: { schedule: items }, pagination, notes: ['Schedule data is online-test scheduling; see get_scheduled_tests.'] };
    },
  }),

  defineTool({
    name: 'get_pending_interviews', title: 'Pending interviews / tests', permission: P, paginated: true, input: {},
    description: 'Scheduled sessions that have not been held yet (status SCHEDULED).',
    handler: async (a) => {
      const { items, pagination } = await listSchedules({ status: 'SCHEDULED' }, a, { testDate: 1, testTime: 1, _id: 1 });
      return { message: `${pagination.total} pending session(s)`, data: { pending: items }, pagination, notes: ['"Technical interview" is not a separate stage in this app; pending items are scheduled online tests.'] };
    },
  }),

  defineTool({
    name: 'get_hiring_statistics', title: 'Hiring statistics', permission: P,
    input: { period: z.enum(['day', 'week', 'month']).default('month'), date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().describe('Any day inside the period (default today)') },
    description: 'Candidates who moved to selected (hired) or rejected during a day, week or month, plus current totals.',
    handler: async (a) => {
      const r = periodRange(a.period, a.date || dateString());
      const moved = await aggregate(HiringPipeline, [{ $match: { stage: { $in: TERMINAL }, movedAt: { $gte: r.from, $lt: r.to } } }, { $group: { _id: '$stage', count: { $sum: 1 } } }]);
      const by = Object.fromEntries(moved.map((m) => [m._id, m.count]));
      const stages = await stageCounts();
      return { message: `${by.selected || 0} candidate(s) selected in this ${a.period}`, data: { period: a.period, from: r.fromYmd, to: r.toYmd, selectedInPeriod: by.selected || 0, rejectedInPeriod: by.rejected || 0, current: summarizeStages(stages), stages }, notes: ['Counts are based on the time a candidate last moved to the stage (movedAt); there is no stage history.'] };
    },
  }),

  defineTool({
    name: 'get_pipeline_conversion_report', title: 'Pipeline conversion report', permission: P, input: { jobId: objectId.optional(), ...dateRangeShape },
    description: 'Share of pipeline candidates in each stage, with selected and rejected rates.',
    handler: async (a) => {
      if (!rangeCheck(a.fromDate, a.toDate)) throw badInput('fromDate must not be after toDate');
      const match = { ...jobFilter(a.jobId), ...(dateCondition(a.fromDate, a.toDate) ? { createdAt: dateCondition(a.fromDate, a.toDate) } : {}) };
      const stages = await stageCounts(match);
      const s = summarizeStages(stages);
      const pct = (n) => (s.total ? Math.round((n / s.total) * 1000) / 10 : null);
      return { message: 'Conversion report generated', data: { total: s.total, stages: stages.map((x) => ({ ...x, percentOfTotal: pct(x.count) })), selectedRatePercent: pct(s.selected), rejectedRatePercent: pct(s.rejected), inProgressPercent: pct(s.inProgress) },
        notes: ['Only each candidate\'s current stage is stored, so true stage-to-stage conversion cannot be computed; these are shares of the current distribution.', NOTE_STAGES] };
    },
  }),
];
