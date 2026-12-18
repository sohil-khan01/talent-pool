import { z } from 'zod';
import { env } from '../config/env.js';
import { requirePermission } from '../middleware/permissions.js';
import { ToolError } from '../utils/errors.js';
import { audit, logError } from '../utils/audit.js';
import { describeArgs } from '../utils/sanitize.js';
import { paginationShape } from '../utils/schemas.js';

export const outputSchema = z.object({
  success: z.boolean(),
  message: z.string(),
  data: z.any().optional(),
  pagination: z.object({
    page: z.number(), limit: z.number(), total: z.number(), totalPages: z.number(), hasMore: z.boolean(),
  }).optional(),
  meta: z.record(z.string(), z.any()).optional(),
  error: z.object({ code: z.string() }).optional(),
});

const asResult = (envelope, isError = false) => ({
  content: [{ type: 'text', text: JSON.stringify(envelope) }],
  structuredContent: envelope,
  ...(isError ? { isError: true } : {}),
});

/**
 * Declares one read-only tool.
 * handler(args, ctx) returns { message, data, pagination?, notes?, meta? } and may throw ToolError.
 * Authorization runs inside the wrapper, so no tool can skip it.
 */
export function defineTool({ name, title, description, permission, input = {}, paginated = false, handler }) {
  const shape = { ...input, ...(paginated ? paginationShape : {}) };
  const config = {
    title,
    description: `${description} (Read-only.)`,
    inputSchema: z.object(shape).strict(),
    outputSchema,
    annotations: { title, readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  };

  const run = async (args, extra) => {
    const started = Date.now();
    const principal = extra?.authInfo?.extra?.principal;
    const base = { event: 'tool_call', tool: name, principal: principal?.id, role: principal?.role, args: describeArgs(args) };
    try {
      requirePermission(principal, permission);
      const out = await handler(args, { principal, timezone: env.BUSINESS_TIMEZONE });
      audit({ ...base, outcome: 'ok', ms: Date.now() - started });
      return asResult({
        success: true,
        message: out.message,
        data: out.data,
        ...(out.pagination ? { pagination: out.pagination } : {}),
        meta: { generatedAt: new Date().toISOString(), timezone: env.BUSINESS_TIMEZONE, ...(out.notes?.length ? { notes: out.notes } : {}), ...(out.meta || {}) },
      });
    } catch (err) {
      if (err instanceof ToolError) {
        audit({ ...base, outcome: 'denied_or_invalid', code: err.code, ms: Date.now() - started });
        return asResult({ success: false, message: err.message, error: { code: err.code } }, true);
      }
      logError(`tool ${name} failed`, err);
      audit({ ...base, outcome: 'error', ms: Date.now() - started });
      return asResult({ success: false, message: 'The request could not be completed due to an internal error.', error: { code: 'INTERNAL_ERROR' } }, true);
    }
  };

  return { name, config, permission, run };
}
