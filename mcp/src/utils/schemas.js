import { z } from 'zod';
import { env } from '../config/env.js';
import { Candidate, HiringPipeline, InterviewSchedule } from '../models.js';

export const objectId = z.string().trim().regex(/^[a-fA-F0-9]{24}$/, 'Must be a 24-character hexadecimal ObjectId');

export const ymd = z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD').refine((s) => {
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(s);
}, 'Not a real calendar date');

/** Plain bounded text. Objects (e.g. {"$ne": null}) are rejected by z.string(). */
export const text = (max = 100) => z.string().trim().min(1).max(max);
export const skillList = z.array(text(60)).min(1).max(10);

export const paginationShape = {
  page: z.number().int().min(1).max(100000).default(1).describe('Page number, starting at 1'),
  limit: z.number().int().min(1).max(env.MCP_MAX_LIMIT).default(env.MCP_DEFAULT_LIMIT).describe(`Items per page (default ${env.MCP_DEFAULT_LIMIT}, max ${env.MCP_MAX_LIMIT})`),
};

export const dateRangeShape = {
  fromDate: ymd.optional().describe('Start day, YYYY-MM-DD (inclusive, business timezone)'),
  toDate: ymd.optional().describe('End day, YYYY-MM-DD (inclusive, business timezone)'),
};

// Enumerations come from the existing schemas, not from a copy.
export const CANDIDATE_STATUS = Candidate.schema.path('threadType').enumValues;
export const PIPELINE_STAGES = HiringPipeline.schema.path('stage').enumValues;
export const TEST_STATUS = InterviewSchedule.schema.path('status').enumValues;

export const rangeCheck = (a, b) => (a === undefined || b === undefined || a <= b);

