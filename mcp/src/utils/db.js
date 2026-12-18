// The ONLY gateway to MongoDB. Read operations only, always lean, always time-limited.
// Callers pass server-built filters/pipelines; nothing from a tool argument is ever used as an operator.
import { env } from '../config/env.js';
import { Candidate } from '../models.js';

/** Casts an already-validated 24-hex string for use in aggregation $match stages (aggregate() does not auto-cast). */
export const oid = (hex) => new Candidate.base.Types.ObjectId(hex);

const opts = () => ({ maxTimeMS: env.MCP_QUERY_TIMEOUT_MS });

export const findMany = (Model, filter, { projection, sort, skip = 0, limit = env.MCP_DEFAULT_LIMIT } = {}) =>
  Model.find(filter, projection).sort(sort).skip(skip).limit(Math.min(limit, env.MCP_MAX_LIMIT)).maxTimeMS(opts().maxTimeMS).lean();

export const findOne = (Model, filter, projection) => Model.findOne(filter, projection).maxTimeMS(opts().maxTimeMS).lean();
export const countDocs = (Model, filter = {}) => Model.countDocuments(filter).maxTimeMS(opts().maxTimeMS);
export const distinctValues = (Model, field, filter = {}) => Model.distinct(field, filter).maxTimeMS(opts().maxTimeMS);
export const aggregate = (Model, pipeline) => Model.aggregate(pipeline).option(opts());

/** Runs a pipeline with $facet paging and returns { rows, total }. */
export async function aggregatePage(Model, pipeline, { page, limit, sort }) {
  const out = await aggregate(Model, [
    ...pipeline,
    { $facet: {
      rows: [{ $sort: sort }, { $skip: (page - 1) * limit }, { $limit: limit }],
      total: [{ $count: 'n' }],
    } },
  ]);
  return { rows: out[0]?.rows || [], total: out[0]?.total?.[0]?.n || 0 };
}

export const pageInfo = (page, limit, total) => ({ page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)), hasMore: page * limit < total });
export const idOf = (doc) => String(doc._id);
