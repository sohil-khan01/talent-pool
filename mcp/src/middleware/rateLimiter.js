import { rateLimit } from 'express-rate-limit';
import { env } from '../config/env.js';

const json429 = (_req, res) => res.status(429).json({ jsonrpc: '2.0', error: { code: -32029, message: 'Too many requests. Slow down and retry shortly.' }, id: null });

// `trust proxy` stays off on purpose: X-Forwarded-For can be forged by any client, so limits are keyed on the socket
// address (for tunnel traffic that is 127.0.0.1, i.e. one shared bucket) plus the authenticated principal.
const noProxyWarning = { xForwardedForHeader: false };

/** Per-credential limit (falls back to IP). Applied after authentication. */
export const requestLimiter = rateLimit({
  windowMs: 60_000,
  limit: env.MCP_RATE_LIMIT_PER_MIN,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator: (req) => `${req.principal?.id || 'anon'}:${req.ip}`,
  handler: json429,
  validate: { keyGeneratorIpFallback: false, ...noProxyWarning },
});

/** Overall limit for every request, applied before authentication. */
export const preAuthLimiter = rateLimit({
  windowMs: 60_000,
  limit: 300,
  standardHeaders: false,
  legacyHeaders: false,
  handler: json429,
  validate: noProxyWarning,
});

/** Strict limit for requests that fail authentication, to slow token guessing. */
export const authFailureLimiter = rateLimit({
  windowMs: 60_000,
  limit: 20,
  skipSuccessfulRequests: true,
  standardHeaders: false,
  legacyHeaders: false,
  handler: json429,
  validate: noProxyWarning,
});
