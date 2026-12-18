import { Candidate } from '../models.js';
import { aggregate, aggregatePage, pageInfo } from '../utils/db.js';
import { cleanText } from '../utils/sanitize.js';
import { containsRe, EXPERIENCE_YEARS_EXPR } from './candidates.js';
import { round1 } from './tests.js';
import { dateCondition } from '../utils/time.js';

const SKILL_STAGES = (contains) => [
  { $unwind: '$skills' },
  { $addFields: { skillKey: { $toLower: { $trim: { input: { $toString: '$skills' } } } }, skillName: { $trim: { input: { $toString: '$skills' } } } } },
  { $match: { skillKey: { $ne: '' }, ...(contains ? { skillKey: containsRe(contains) } : {}) } },
  // one count per candidate per skill even if a skill is listed twice
  { $group: { _id: { s: '$skillKey', c: '$_id' }, name: { $first: '$skillName' } } },
  { $group: { _id: '$_id.s', name: { $first: '$name' }, candidates: { $sum: 1 } } },
];

export async function skillDistribution({ top = 20, contains, fromDate, toDate } = {}) {
  const created = dateCondition(fromDate, toDate);
  const base = created ? [{ $match: { createdAt: created } }] : [];
  const [rows, totalRow] = await Promise.all([
    aggregate(Candidate, [...base, ...SKILL_STAGES(contains), { $sort: { candidates: -1, _id: 1 } }, { $limit: top }]),
    aggregate(Candidate, [...base, { $count: 'n' }]),
  ]);
  const total = totalRow[0]?.n || 0;
  return { totalCandidates: total, skills: rows.map((r) => ({ skill: cleanText(r.name, 60), candidates: r.candidates, percentOfCandidates: total ? round1((r.candidates / total) * 100) : null })) };
}

export async function availableSkills({ contains }, { page, limit }) {
  const { rows, total } = await aggregatePage(Candidate, [...SKILL_STAGES(contains)], { page, limit, sort: { candidates: -1, _id: 1 } });
  return { items: rows.map((r) => ({ skill: cleanText(r.name, 60), candidates: r.candidates })), pagination: pageInfo(page, limit, total) };
}

export const EXPERIENCE_BUCKETS = [
  { label: 'Not stated', min: null, max: null },
  { label: '0-1 years', min: 0, max: 1 }, { label: '1-3 years', min: 1, max: 3 }, { label: '3-5 years', min: 3, max: 5 },
  { label: '5-8 years', min: 5, max: 8 }, { label: '8+ years', min: 8, max: null },
];

export async function experienceDistribution() {
  const branches = EXPERIENCE_BUCKETS.slice(1).map((b) => ({
    case: { $and: [{ $gte: ['$expYears', b.min] }, ...(b.max === null ? [] : [{ $lt: ['$expYears', b.max] }])] }, then: b.label,
  }));
  const rows = await aggregate(Candidate, [
    { $addFields: { expYears: EXPERIENCE_YEARS_EXPR } },
    { $group: { _id: { $switch: { branches: [{ case: { $eq: [{ $type: '$expYears' }, 'null'] }, then: 'Not stated' }, ...branches], default: 'Not stated' } }, count: { $sum: 1 } } },
  ]);
  const by = Object.fromEntries(rows.map((r) => [r._id, r.count]));
  const total = Object.values(by).reduce((a, b) => a + b, 0);
  return { total, buckets: EXPERIENCE_BUCKETS.map((b) => ({ range: b.label, candidates: by[b.label] || 0, percent: total ? round1(((by[b.label] || 0) / total) * 100) : null })) };
}

export async function talentStatistics() {
  const [row] = await aggregate(Candidate, [{ $facet: {
    total: [{ $count: 'n' }],
    byStatus: [{ $group: { _id: '$threadType', count: { $sum: 1 } } }],
    bySource: [{ $group: { _id: '$source', count: { $sum: 1 } } }, { $sort: { count: -1 } }],
    byLocation: [{ $match: { location: { $nin: [null, ''] } } }, { $group: { _id: { $toLower: '$location' }, name: { $first: '$location' }, count: { $sum: 1 } } }, { $sort: { count: -1 } }, { $limit: 10 }],
    withResume: [{ $match: { resumePath: { $nin: [null, ''] } } }, { $count: 'n' }],
  } }]);
  return {
    totalCandidates: row.total[0]?.n || 0, withResume: row.withResume[0]?.n || 0,
    byStatus: Object.fromEntries(row.byStatus.map((x) => [x._id, x.count])),
    bySource: row.bySource.map((x) => ({ source: x._id, count: x.count })),
    topLocations: row.byLocation.map((x) => ({ location: cleanText(x.name, 80), count: x.count })),
  };
}
