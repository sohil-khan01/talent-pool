import { z } from 'zod';
import { defineTool } from './define.js';
import { Candidate, HiringPipeline, InterviewSchedule, TestResult } from '../models.js';
import { aggregate, countDocs, oid } from '../utils/db.js';
import { objectId, rangeCheck, ymd } from '../utils/schemas.js';
import { badInput } from '../utils/errors.js';
import { addDays, dateString, dayRange, periodRange } from '../utils/time.js';
import { env } from '../config/env.js';
import { resultStats, completionStats, performanceByCategory } from '../services/tests.js';
import { stageCounts, summarizeStages } from '../services/pipeline.js';
import { skillDistribution } from '../services/talent.js';
import { resumeStages } from '../services/resumes.js';

const P = 'reports:read';
const byDay = (field = '$createdAt') => ({ $dateToString: { format: '%Y-%m-%d', date: field, timezone: env.BUSINESS_TIMEZONE } });
const series = (rows, from, to) => {
  const m = new Map(rows.map((r) => [r._id, r.count]));
  const out = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push({ date: d, count: m.get(d) || 0 });
  return out;
};
const dailyCounts = async (Model, match, field) => (await aggregate(Model, [{ $match: match }, { $group: { _id: byDay(field), count: { $sum: 1 } } }]));
const chart = (type, s, name) => ({ type, labels: s.map((x) => x.date), series: [{ name, values: s.map((x) => x.count) }] });

async function periodReport(period, date) {
  const r = periodRange(period, date || dateString());
  const prev = periodRange(period, addDays(r.fromYmd, -1));
  const inRange = (x) => ({ $gte: x.from, $lt: x.to });
  const [added, addedPrev, perDay, resumes, resultsNow, resultsPrev, moves, scheduled] = await Promise.all([
    countDocs(Candidate, { createdAt: inRange(r) }), countDocs(Candidate, { createdAt: inRange(prev) }),
    dailyCounts(Candidate, { createdAt: inRange(r) }),
    aggregate(Candidate, [...resumeStages(), { $match: { createdAt: inRange(r) } }, { $count: 'n' }]),
    resultStats({ fromDate: r.fromYmd, toDate: r.toYmd }), resultStats({ fromDate: prev.fromYmd, toDate: prev.toYmd }),
    aggregate(HiringPipeline, [{ $match: { stage: { $in: ['selected', 'rejected'] }, movedAt: inRange(r) } }, { $group: { _id: '$stage', count: { $sum: 1 } } }]),
    countDocs(InterviewSchedule, { testDate: { $gte: r.fromYmd, $lte: r.toYmd } }),
  ]);
  const days = series(perDay, r.fromYmd, r.toYmd);
  const mv = Object.fromEntries(moves.map((m) => [m._id, m.count]));
  return {
    period, from: r.fromYmd, to: r.toYmd, previousPeriod: { from: prev.fromYmd, to: prev.toYmd },
    candidates: { added, previousPeriodAdded: addedPrev, change: added - addedPrev, perDay: days },
    resumesUploaded: resumes[0]?.n || 0,
    onlineTests: { scheduledForPeriod: scheduled, submitted: resultsNow.attempts, previousSubmitted: resultsPrev.attempts, averagePercentage: resultsNow.averagePercentage, previousAveragePercentage: resultsPrev.averagePercentage, passRate: resultsNow.passRate },
    hiring: { selected: mv.selected || 0, rejected: mv.rejected || 0 },
    chart: chart('bar', days, 'Candidates added'),
  };
}

const reportDate = { date: ymd.optional().describe('Any day inside the period (default today)') };
const periodTool = (period) => defineTool({
  name: `get_${{ day: 'daily', week: 'weekly', month: 'monthly' }[period]}_recruitment_report`, title: `${period} recruitment report`, permission: P, input: reportDate,
  description: `Recruitment report for a ${period} (business timezone ${env.BUSINESS_TIMEZONE}), compared with the previous ${period}: candidates, resumes, tests and hiring outcomes.`,
  handler: async (a) => ({ message: `${period} report generated`, data: await periodReport(period, a.date), notes: ['Resume upload dates use the candidate record creation time. Hiring counts use the last time a candidate moved to selected/rejected.'] }),
});

const rangeInput = { fromDate: ymd.optional(), toDate: ymd.optional() };
const resolveRange = (a, defDays = 30) => {
  const to = a.toDate || dateString();
  const from = a.fromDate || addDays(to, -(defDays - 1));
  if (!rangeCheck(from, to)) throw badInput('fromDate must not be after toDate');
  if ((new Date(to) - new Date(from)) / 86_400_000 > 366) throw badInput('Range must be 366 days or less');
  return { from, to };
};

export const reportTools = [
  periodTool('day'), periodTool('week'), periodTool('month'),

  defineTool({
    name: 'get_candidate_growth_report', title: 'Candidate growth report', permission: P,
    input: { months: z.number().int().min(1).max(24).default(6) },
    description: 'Candidates added per month with a running total, for a line chart.',
    handler: async ({ months }) => {
      const now = new Date();
      const from = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (months - 1), 1));
      const [rows, before] = await Promise.all([
        aggregate(Candidate, [{ $match: { createdAt: { $gte: from } } }, { $group: { _id: { $dateToString: { format: '%Y-%m', date: '$createdAt', timezone: env.BUSINESS_TIMEZONE } }, count: { $sum: 1 } } }, { $sort: { _id: 1 } }]),
        countDocs(Candidate, { createdAt: { $lt: from } }),
      ]);
      let running = before;
      const data = rows.map((r) => ({ month: r._id, added: r.count, total: (running += r.count) }));
      return { message: `Growth over ${months} month(s)`, data: { startingTotal: before, months: data, chart: { type: 'line', labels: data.map((d) => d.month), series: [{ name: 'Added', values: data.map((d) => d.added) }, { name: 'Total', values: data.map((d) => d.total) }] } }, notes: ['Months with no new candidates are omitted.'] };
    },
  }),

  defineTool({
    name: 'get_resume_upload_report', title: 'Resume upload report', permission: P, input: rangeInput,
    description: 'Resumes on record per day for a date range (default last 30 days), with parsing status totals.',
    handler: async (a) => {
      const { from, to } = resolveRange(a);
      const { from: f, to: t } = dayRange(from, to);
      const [perDay, status] = await Promise.all([
        aggregate(Candidate, [...resumeStages(), { $match: { createdAt: { $gte: f, $lt: t } } }, { $group: { _id: byDay(), count: { $sum: 1 } } }]),
        aggregate(Candidate, [...resumeStages(), { $match: { createdAt: { $gte: f, $lt: t } } }, { $group: { _id: '$parsingStatus', count: { $sum: 1 } } }]),
      ]);
      const s = series(perDay, from, to);
      return { message: `${s.reduce((n, x) => n + x.count, 0)} resume(s) between ${from} and ${to}`, data: { from, to, perDay: s, byParsingStatus: Object.fromEntries(status.map((x) => [x._id, x.count])), chart: chart('bar', s, 'Resumes') }, notes: ['The app stores no separate resume upload date; the candidate record creation time is used.'] };
    },
  }),

  defineTool({
    name: 'get_online_test_report', title: 'Online test report', permission: P, input: rangeInput,
    description: 'Completed assessments for a date range (default last 30 days): per day, per category, averages and completion.',
    handler: async (a) => {
      const { from, to } = resolveRange(a);
      const { from: f, to: t } = dayRange(from, to);
      const args = { fromDate: from, toDate: to };
      const [perDay, stats, cats, completion] = await Promise.all([dailyCounts(TestResult, { createdAt: { $gte: f, $lt: t } }), resultStats(args), performanceByCategory(args), completionStats(args)]);
      const s = series(perDay, from, to);
      return { message: `${stats.attempts} submitted assessment(s) between ${from} and ${to}`, data: { from, to, overall: stats, byCategory: cats, completion, perDay: s, chart: chart('line', s, 'Submissions') }, notes: ['Completion uses the scheduled test date within the range; results use the submission date.'] };
    },
  }),

  defineTool({
    name: 'get_hiring_pipeline_report', title: 'Hiring pipeline report', permission: P, input: { jobId: objectId.optional(), ...rangeInput },
    description: 'Current pipeline distribution plus candidates who entered the pipeline per day in a range (default last 30 days).',
    handler: async (a) => {
      const { from, to } = resolveRange(a);
      const { from: f, to: t } = dayRange(from, to);
      const base = a.jobId ? { jobId: oid(a.jobId) } : {};
      const [stages, perDay] = await Promise.all([stageCounts(base), dailyCounts(HiringPipeline, { ...base, createdAt: { $gte: f, $lt: t } })]);
      const s = series(perDay, from, to);
      return { message: 'Pipeline report generated', data: { from, to, current: { ...summarizeStages(stages), stages }, enteredPipelinePerDay: s, chart: { type: 'pie', labels: stages.map((x) => x.stage), series: [{ name: 'Candidates', values: stages.map((x) => x.count) }] } } };
    },
  }),

  defineTool({
    name: 'get_skill_distribution_report', title: 'Skill distribution report', permission: P,
    input: { top: z.number().int().min(1).max(50).default(20), ...rangeInput },
    description: 'Most common skills among candidates (optionally those added in a date range) with shares.',
    handler: async (a) => {
      if (!rangeCheck(a.fromDate, a.toDate)) throw badInput('fromDate must not be after toDate');
      const d = await skillDistribution(a);
      return { message: `Top ${d.skills.length} skill(s)`, data: { ...d, chart: { type: 'bar', labels: d.skills.map((s) => s.skill), series: [{ name: 'Candidates', values: d.skills.map((s) => s.candidates) }] } } };
    },
  }),
];
