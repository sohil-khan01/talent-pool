import { HiringPipeline } from '../models.js';
import { aggregate } from '../utils/db.js';
import { PIPELINE_STAGES } from '../utils/schemas.js';

export const TERMINAL = ['selected', 'rejected'];

/** Candidate count for every stage configured in the HiringPipeline schema (zero-filled, in schema order). */
export async function stageCounts(match = {}) {
  const rows = await aggregate(HiringPipeline, [{ $match: match }, { $group: { _id: '$stage', count: { $sum: 1 } } }]);
  const by = Object.fromEntries(rows.map((r) => [r._id, r.count]));
  return PIPELINE_STAGES.map((stage, order) => ({ stage, order: order + 1, count: by[stage] || 0 }));
}

export const summarizeStages = (stages) => {
  const total = stages.reduce((n, s) => n + s.count, 0);
  const get = (s) => stages.find((x) => x.stage === s)?.count || 0;
  return { total, inProgress: stages.filter((s) => !TERMINAL.includes(s.stage)).reduce((n, s) => n + s.count, 0), selected: get('selected'), rejected: get('rejected') };
};
