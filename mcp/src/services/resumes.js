import { Candidate } from '../models.js';
import { aggregate, aggregatePage, pageInfo } from '../utils/db.js';
import { cleanText } from '../utils/sanitize.js';
import { dateCondition, dateString, periodRange } from '../utils/time.js';
import { env } from '../config/env.js';

const size = (f) => ({ $size: { $ifNull: [f, []] } });
const EXTRACTED = { $or: [
  { $gt: [size('$skills'), 0] }, { $gt: [size('$experience'), 0] }, { $gt: [size('$education'), 0] },
  { $gt: [{ $strLenCP: { $ifNull: ['$professionalSummary', ''] } }, 0] },
] };

/** Candidates that have a resume file on record, with a derived parsing status. */
export const resumeStages = ({ fromDate, toDate, parsing } = {}) => {
  const match = { resumePath: { $nin: [null, ''] } };
  const created = dateCondition(fromDate, toDate);
  if (created) match.createdAt = created;
  const stages = [
    { $match: match },
    { $addFields: { parsingStatus: { $cond: [EXTRACTED, 'PARSED', 'PARSING_FAILED_OR_EMPTY'] } } },
  ];
  if (parsing) stages.push({ $match: { parsingStatus: parsing } });
  return stages;
};

export async function listResumes(filters, { page, limit }) {
  const { rows, total } = await aggregatePage(Candidate, [
    ...resumeStages(filters),
    { $project: { name: 1, resumeFileType: 1, parsingStatus: 1, createdAt: 1, updatedAt: 1, skillCount: size('$skills'), title: 1 } },
  ], { page, limit, sort: { createdAt: -1, _id: -1 } });
  return {
    items: rows.map((r) => ({
      candidateId: String(r._id), name: cleanText(r.name, 120), currentDesignation: cleanText(r.title, 120) || null,
      fileType: r.resumeFileType || null, parsingStatus: r.parsingStatus, skillsExtracted: r.skillCount,
      recordCreatedAt: r.createdAt, lastUpdatedAt: r.updatedAt,
    })),
    pagination: pageInfo(page, limit, total),
  };
}

export async function resumeStatistics() {
  const today = dateString();
  const ranges = { today: periodRange('day', today), thisWeek: periodRange('week', today), thisMonth: periodRange('month', today) };
  const inRange = (r) => ({ $sum: { $cond: [{ $and: [{ $gte: ['$createdAt', r.from] }, { $lt: ['$createdAt', r.to] }] }, 1, 0] } });
  const [row] = await aggregate(Candidate, [
    ...resumeStages(),
    { $facet: {
      totals: [{ $group: { _id: null, withResume: { $sum: 1 }, today: inRange(ranges.today), thisWeek: inRange(ranges.thisWeek), thisMonth: inRange(ranges.thisMonth) } }],
      byStatus: [{ $group: { _id: '$parsingStatus', count: { $sum: 1 } } }],
      byType: [{ $group: { _id: { $ifNull: ['$resumeFileType', 'unknown'] }, count: { $sum: 1 } } }, { $sort: { count: -1 } }],
    } },
  ]);
  const totalCandidates = await Candidate.estimatedDocumentCount();
  const t = row?.totals?.[0] || { withResume: 0, today: 0, thisWeek: 0, thisMonth: 0 };
  return {
    totalCandidates, candidatesWithResume: t.withResume, candidatesWithoutResume: Math.max(0, totalCandidates - t.withResume),
    uploaded: { today: t.today, thisWeek: t.thisWeek, thisMonth: t.thisMonth },
    byParsingStatus: Object.fromEntries((row?.byStatus || []).map((x) => [x._id, x.count])),
    byFileType: (row?.byType || []).map((x) => ({ fileType: x._id || 'unknown', count: x.count })),
    timezone: env.BUSINESS_TIMEZONE,
  };
}
