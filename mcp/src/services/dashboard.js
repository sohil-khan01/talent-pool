import { Candidate, HiringPipeline, InterviewSchedule, JobDescription, Member } from '../models.js';
import { aggregate, countDocs } from '../utils/db.js';
import { dateString, lastNDaysCondition, periodRange } from '../utils/time.js';
import { env } from '../config/env.js';
import { searchCandidates } from './candidates.js';
import { resultStats, completionStats } from './tests.js';
import { stageCounts } from './pipeline.js';

export const OPEN_JOB_FILTER = { status: 'SUCCESS' };

export const newCandidates = (days) => countDocs(Candidate, { createdAt: lastNDaysCondition(days) });

export async function memberCounts() {
  const rows = await aggregate(Member, [{ $group: { _id: { status: '$status', role: '$role' }, count: { $sum: 1 } } }]);
  const byStatus = {}; const activeByRole = {};
  for (const r of rows) {
    byStatus[r._id.status] = (byStatus[r._id.status] || 0) + r.count;
    if (r._id.status === 'ACTIVE') activeByRole[r._id.role] = (activeByRole[r._id.role] || 0) + r.count;
  }
  return { byStatus, activeByRole, active: byStatus.ACTIVE || 0, total: Object.values(byStatus).reduce((a, b) => a + b, 0) - (byStatus.DELETED || 0) };
}

export async function candidateBreakdown() {
  const [row] = await aggregate(Candidate, [{ $facet: {
    byStatus: [{ $group: { _id: '$threadType', count: { $sum: 1 } } }],
    bySource: [{ $group: { _id: '$source', count: { $sum: 1 } } }, { $sort: { count: -1 } }],
  } }]);
  return { byStatus: Object.fromEntries(row.byStatus.map((x) => [x._id, x.count])), bySource: row.bySource.map((x) => ({ source: x._id, count: x.count })) };
}

export async function dashboardSummary() {
  const today = dateString();
  const [total, todayN, week, month, members, openPositions, stages, breakdown, tests, completion, recent, withResume] = await Promise.all([
    countDocs(Candidate), countDocs(Candidate, { createdAt: lastNDaysCondition(1) }), newCandidates(7),
    countDocs(Candidate, { createdAt: { $gte: periodRange('month', today).from, $lt: periodRange('month', today).to } }),
    memberCounts(), countDocs(JobDescription, OPEN_JOB_FILTER), stageCounts(), candidateBreakdown(), resultStats(), completionStats(),
    searchCandidates({}, { page: 1, limit: 5, sort: 'newest' }), countDocs(Candidate, { resumePath: { $nin: [null, ''] } }),
  ]);
  return {
    asOf: new Date().toISOString(), timezone: env.BUSINESS_TIMEZONE,
    candidates: { total, addedToday: todayN, addedLast7Days: week, addedThisMonth: month, byStatus: breakdown.byStatus, withResume },
    openPositions, teamMembers: { active: members.active },
    pipeline: { stages },
    onlineTests: { assigned: completion, results: tests },
    recentCandidates: recent.items.map((c) => ({ candidateId: c.candidateId, name: c.name, currentDesignation: c.currentDesignation, registeredAt: c.registeredAt })),
  };
}

export async function pipelineHealth() {
  const stages = await stageCounts();
  const total = stages.reduce((n, s) => n + s.count, 0);
  const cutoff = new Date(Date.now() - 7 * 86_400_000);
  const stuckAgg = await aggregate(HiringPipeline, [{ $match: { stage: { $nin: ['selected', 'rejected'] }, movedAt: { $lte: cutoff } } }, { $group: { _id: '$stage', count: { $sum: 1 } } }]);
  const stuck = Object.fromEntries(stuckAgg.map((s) => [s._id, s.count]));
  const active = stages.filter((s) => !['selected', 'rejected'].includes(s.stage));
  const bottleneck = [...active].sort((a, b) => b.count - a.count)[0];
  const stuckTotal = Object.values(stuck).reduce((a, b) => a + b, 0);
  const noInvite = await countDocs(InterviewSchedule, { status: 'SCHEDULED', testLinkSent: false });
  return {
    totalInPipeline: total, stages, stuckOver7Days: { total: stuckTotal, byStage: stuck },
    largestActiveStage: bottleneck && bottleneck.count ? { stage: bottleneck.stage, count: bottleneck.count } : null,
    scheduledTestsWithoutInvitation: noInvite,
    signals: [
      ...(stuckTotal ? [`${stuckTotal} candidate(s) have not moved for 7+ days`] : []),
      ...(noInvite ? [`${noInvite} scheduled test(s) have no invitation sent`] : []),
      ...(total === 0 ? ['No candidates are in any job pipeline'] : []),
    ],
  };
}

export const monthTrend = async (months = 6) => {
  const from = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth() - (months - 1), 1));
  const rows = await aggregate(Candidate, [{ $match: { createdAt: { $gte: from } } }, { $group: { _id: { $dateToString: { format: '%Y-%m', date: '$createdAt', timezone: env.BUSINESS_TIMEZONE } }, count: { $sum: 1 } } }, { $sort: { _id: 1 } }]);
  return rows.map((r) => ({ month: r._id, candidatesAdded: r.count }));
};

