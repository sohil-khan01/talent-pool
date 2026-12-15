/**
 * Shared AI helper for the premium features (Talent Radar, JD Matcher, Resume Customizer, Messaging, Pipeline).
 *
 *   - uses the same Groq key and model fallback as resume parsing
 *   - answers are cached, so repeating a click costs no tokens (the free Groq plan allows ~8000 tokens/minute)
 *   - calls run one or two at a time, and a "rate limit, try again in 6s" answer is waited out once
 *   - when the AI is not configured or fails, `aiJson` returns { ok:false, reason } and every caller falls back
 *     to a rule-based answer, so a feature never breaks because of the AI
 *
 * Only what the task needs is sent to the AI: never a candidate's email, phone or links.
 */
import crypto from 'node:crypto';
import { isAiConfigured, askGroqJson } from './resumeParserService.js';

const CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const CACHE_MAX = 300;
const MAX_PARALLEL = 2;
const cache = new Map();
let running = 0;
const waiting = [];

export const aiAvailable = () => isAiConfigured();

export const hash = (...parts) => crypto.createHash('sha1').update(parts.map((p) => (typeof p === 'string' ? p : JSON.stringify(p))).join('|')).digest('hex').slice(0, 16);

const acquire = () => new Promise((resolve) => {
  if (running < MAX_PARALLEL) { running += 1; resolve(); } else waiting.push(resolve);
});
const release = () => {
  const next = waiting.shift();
  if (next) next(); else running -= 1;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** "Please try again in 7.9575s" -> 8000 ms, or null. */
const retryAfterMs = (err) => {
  const msg = err?.response?.data?.error?.message || '';
  const m = msg.match(/try again in\s+([\d.]+)\s*(ms|s)/i);
  if (!m) return null;
  return Math.ceil(Number(m[1]) * (m[2].toLowerCase() === 'ms' ? 1 : 1000)) + 300;
};

const describeFailure = (err) => {
  const status = err?.response?.status;
  if (status === 429) return 'AI is busy right now (rate limit)';
  if (status === 401) return 'AI key was rejected';
  if (err instanceof SyntaxError) return 'AI answered in an unexpected format';
  if (err?.code === 'ECONNABORTED') return 'AI took too long to answer';
  return 'AI is not reachable right now';
};

/**
 * @param {{ system: string, user: string, cacheKey?: string }} job
 * @returns {Promise<{ ok: true, data: object, cached: boolean } | { ok: false, reason: string }>}
 */
export const aiJson = async ({ system, user, cacheKey }) => {
  if (!isAiConfigured()) return { ok: false, reason: 'AI key is not configured' };
  const key = cacheKey ? hash(cacheKey, system) : null;
  if (key) {
    const hit = cache.get(key);
    if (hit && hit.expires > Date.now()) return { ok: true, data: hit.value, cached: true };
  }
  await acquire();
  try {
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        const data = await askGroqJson(system, user);
        if (!data || typeof data !== 'object') throw new SyntaxError('not an object');
        if (key) {
          if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value);
          cache.set(key, { value: data, expires: Date.now() + CACHE_TTL_MS });
        }
        return { ok: true, data, cached: false };
      } catch (err) {
        const wait = err?.response?.status === 429 ? retryAfterMs(err) : null;
        if (wait && wait <= 15000 && attempt === 0) { await sleep(wait); continue; }
        console.warn(`AI call failed: ${err?.response?.status || err.message}`);
        return { ok: false, reason: describeFailure(err) };
      }
    }
    return { ok: false, reason: 'AI is busy right now (rate limit)' };
  } finally {
    release();
  }
};

// ── small helpers the AI features share ───────────────────────────────────────
export const str = (v, max = 400) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
export const strList = (v, maxItems = 10, maxLen = 200) =>
  (Array.isArray(v) ? v : []).map((x) => str(typeof x === 'object' && x ? (x.text ?? x.name ?? '') : x, maxLen)).filter(Boolean).slice(0, maxItems);

/** What the AI is allowed to see about a candidate: work and skills, nothing that identifies or contacts them. */
export const profileForAi = (c) => ({
  name: str(c.name, 80),
  title: str(c.title, 80),
  totalExperience: str(c.totalExperience, 30),
  location: str(c.location, 80),
  summary: str(c.professionalSummary, 500),
  skills: (c.skills || []).slice(0, 40),
  experience: (c.experience || []).slice(0, 5).map((e) => ({
    position: str(e.position, 80), company: str(e.company, 80), duration: str(e.duration, 40),
    highlights: [str(e.description, 250), ...(e.achievements || []).slice(0, 3).map((a) => str(a, 200))].filter(Boolean),
  })),
  education: (c.education || []).slice(0, 3).map((e) => `${str(e.degree, 80)} ${str(e.institution, 80)}`.trim()),
  projects: (c.projects || []).slice(0, 4).map((p) => ({ title: str(p.title, 80), technologies: (p.technologies || []).slice(0, 8) })),
  certifications: (c.certifications || []).slice(0, 5).map((x) => str(typeof x === 'string' ? x : x?.name, 80)),
});

export const _resetAiCacheForTests = () => cache.clear();
