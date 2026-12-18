import { z } from 'zod';
import { defineTool } from './define.js';
import { Candidate, JobDescription } from '../models.js';
import { countDocs, findMany } from '../utils/db.js';
import { cleanText } from '../utils/sanitize.js';
import { candidateBreakdown, dashboardSummary, memberCounts, monthTrend, newCandidates, OPEN_JOB_FILTER, pipelineHealth } from '../services/dashboard.js';
import { JD_PROJECTION, toJdSummary } from '../services/jd.js';
import { resultStats, completionStats } from '../services/tests.js';

const P = 'dashboard:read';
const NOTE_OPEN = 'The app has no open/closed flag on job descriptions. "Open" means a job description with status SUCCESS. (The website dashboard shows a fixed placeholder of 5; this tool does not.)';

export const dashboardTools = [
  defineTool({
    name: 'get_dashboard_summary', title: 'Recruitment dashboard summary', permission: P,
    description: 'Complete live recruitment summary: candidates, new arrivals, open positions, team size, pipeline stages, online tests and recent candidates.',
    handler: async () => ({ message: 'Dashboard summary retrieved successfully', data: await dashboardSummary(), notes: [NOTE_OPEN] }),
  }),
  defineTool({
    name: 'get_total_candidates', title: 'Total candidates', permission: P,
    description: 'Total number of registered candidates, with the active/passive split.',
    handler: async () => {
      const [total, b] = await Promise.all([countDocs(Candidate), candidateBreakdown()]);
      return { message: `${total} candidate(s) registered`, data: { total, byStatus: b.byStatus } };
    },
  }),
  defineTool({
    name: 'get_new_candidates', title: 'New candidates', permission: P,
    description: 'How many candidates were added in the last N days (default 7).',
    input: { days: z.number().int().min(1).max(365).default(7) },
    handler: async ({ days }) => {
      const count = await newCandidates(days);
      return { message: `${count} candidate(s) added in the last ${days} day(s)`, data: { days, count } };
    },
  }),
  defineTool({
    name: 'get_open_positions', title: 'Open positions', permission: P,
    description: 'Number and list of open job positions, computed from stored job descriptions.',
    handler: async () => {
      const [count, jobs] = await Promise.all([countDocs(JobDescription, OPEN_JOB_FILTER), findMany(JobDescription, OPEN_JOB_FILTER, { projection: JD_PROJECTION, sort: { createdAt: -1 }, limit: 50 })]);
      return { message: `${count} open position(s)`, data: { count, positions: jobs.map((j) => ({ jobId: String(j._id), title: cleanText(j.title, 150), requiredSkills: toJdSummary(j).requiredSkills })) }, notes: [NOTE_OPEN] };
    },
  }),
  defineTool({
    name: 'get_team_members_count', title: 'Team members count', permission: 'members:read',
    description: 'Number of team members by status and active members by role.',
    handler: async () => { const m = await memberCounts(); return { message: `${m.active} active team member(s)`, data: m }; },
  }),
  defineTool({
    name: 'get_recruitment_statistics', title: 'Recruitment statistics', permission: P,
    description: 'Candidates by source and status, six-month candidate trend, test results and completion.',
    handler: async () => {
      const [b, trend, tests, completion] = await Promise.all([candidateBreakdown(), monthTrend(6), resultStats(), completionStats()]);
      return { message: 'Recruitment statistics retrieved', data: { ...b, monthlyCandidates: trend, tests, testCompletion: completion, chart: { type: 'line', labels: trend.map((t) => t.month), series: [{ name: 'Candidates added', values: trend.map((t) => t.candidatesAdded) }] } } };
    },
  }),
  defineTool({
    name: 'get_pipeline_health', title: 'Pipeline health', permission: P,
    description: 'Pipeline health: stage counts, candidates not moved for 7+ days, largest stage and scheduled tests without an invitation.',
    handler: async () => ({ message: 'Pipeline health retrieved', data: await pipelineHealth(), notes: ['Stuck = no stage change for 7 days (movedAt).'] }),
  }),
];
