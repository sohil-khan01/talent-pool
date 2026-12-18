import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { z } from 'zod';

export const MCP_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
dotenv.config({ path: join(MCP_ROOT, '.env') });

export const ROLES = ['ADMIN', 'MANAGER', 'TEAM_LEAD', 'SENIOR_RECRUITER', 'RECRUITER', 'HR_EXECUTIVE'];

const list = (v) => String(v ?? '').split(',').map((s) => s.trim()).filter(Boolean);
const bool = (def) => z.preprocess((v) => (v === undefined || v === '' ? def : String(v).toLowerCase() === 'true'), z.boolean());
const optional = z.preprocess((v) => (v === '' ? undefined : v), z.string().optional());

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  MCP_SERVER_NAME: z.string().default('talentpool-ai-mcp'),
  MCP_HOST: z.string().default('127.0.0.1'),
  MCP_PORT: z.coerce.number().int().min(0).max(65535).default(8787),
  MCP_PUBLIC_URL: optional,
  MONGODB_URI: optional,
  BACKEND_BASE_URL: optional,
  MCP_DEV_TOKEN: optional,
  MCP_DEV_ROLE: z.enum(ROLES).default('RECRUITER'),
  MCP_READ_ONLY: bool(true),
  MCP_DEFAULT_LIMIT: z.coerce.number().int().min(1).max(100).default(20),
  MCP_MAX_LIMIT: z.coerce.number().int().min(1).max(100).default(100),
  MCP_ALLOWED_HOSTS: z.string().default('localhost,127.0.0.1'),
  MCP_ALLOWED_ORIGINS: z.string().default(''),
  MCP_RATE_LIMIT_PER_MIN: z.coerce.number().int().min(1).default(120),
  MCP_QUERY_TIMEOUT_MS: z.coerce.number().int().min(500).default(8000),
  MCP_ALLOW_NON_LOCAL_BIND: bool(false),
  // Unauthenticated access (for ChatGPT 'No authentication' demos). Only honoured while connected to the synthetic database.
  MCP_ALLOW_ANONYMOUS_SYNTHETIC: bool(false),
  // Serve the synthetic database instead of MONGODB_URI's database (for trying OAuth with fake data first).
  MCP_USE_SYNTHETIC_DB: bool(false),
  MCP_ANONYMOUS_ROLE: z.enum(['RECRUITER', 'HR_EXECUTIVE', 'SENIOR_RECRUITER', 'TEAM_LEAD']).default('RECRUITER'),
  BUSINESS_TIMEZONE: z.string().default('Asia/Kolkata'),
  // OAuth 2.1. "builtin": this server is also the authorization server and signs users in with their TalentPool
  // member login. "external": tokens come from another provider (Auth0/Okta/Keycloak). "off": no OAuth.
  MCP_OAUTH_MODE: z.preprocess((v) => (v === '' ? undefined : v), z.enum(['off', 'builtin', 'external']).optional()),
  MCP_OAUTH_SCOPES: z.string().default('tpms.read'),
  MCP_OAUTH_ALLOWED_REDIRECT_URIS: z.string().default('https://chatgpt.com/connector/oauth/,https://chatgpt.com/connector_platform_oauth_redirect,http://localhost:6274/oauth/callback,http://localhost:6274/oauth/callback/debug'),
  MCP_OAUTH_ACCESS_TOKEN_TTL: z.coerce.number().int().min(60).max(86400).default(3600),
  MCP_OAUTH_REFRESH_TOKEN_TTL: z.coerce.number().int().min(3600).max(90 * 86400).default(30 * 86400),
  MCP_OAUTH_STATE_DIR: optional,
  // External-provider resource-server settings
  MCP_OAUTH_ISSUER: optional,
  MCP_OAUTH_AUDIENCE: optional,
  MCP_OAUTH_JWKS_URI: optional,
  MCP_OAUTH_ROLE_CLAIM: z.string().default('role'),
  MCP_OAUTH_REQUIRED_SCOPE: optional,
});

export function loadEnv(source = process.env) {
  const parsed = schema.safeParse(source);
  if (!parsed.success) {
    const msg = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw new Error(`Invalid MCP configuration: ${msg}`);
  }
  const e = parsed.data;
  // Phase 1 guard rails. These are refusals, not warnings.
  if (!e.MCP_READ_ONLY) throw new Error('MCP_READ_ONLY=false is not supported: Phase 1 is read-only.');
  if (source.NODE_ENV === 'production') throw new Error('NODE_ENV=production is refused: Phase 1 is local development only.');
  if (e.MCP_DEFAULT_LIMIT > e.MCP_MAX_LIMIT) throw new Error('MCP_DEFAULT_LIMIT must not exceed MCP_MAX_LIMIT.');
  if (!e.MCP_ALLOW_NON_LOCAL_BIND && !['127.0.0.1', 'localhost', '::1'].includes(e.MCP_HOST)) {
    throw new Error('MCP_HOST must be a loopback address (set MCP_ALLOW_NON_LOCAL_BIND=true to override).');
  }
  if (e.MCP_DEV_TOKEN && /^eyJ[\w-]*\.[\w-]+\.[\w-]*$/.test(e.MCP_DEV_TOKEN)) {
    throw new Error('MCP_DEV_TOKEN looks like a website login token (JWT). It must be its own random secret, e.g. node -e "console.log(require(\'crypto\').randomBytes(24).toString(\'hex\'))"');
  }
  if (e.MCP_DEV_TOKEN && (e.MCP_DEV_TOKEN.length < 32 || /^(change|your|todo|xxx)/i.test(e.MCP_DEV_TOKEN))) {
    throw new Error('MCP_DEV_TOKEN must be a random string of at least 32 characters.');
  }
  // Host allow-list for the MCP SDK's hostHeaderValidation: exact hostnames only (it ignores ports itself).
  const allowedHosts = list(e.MCP_ALLOWED_HOSTS).map((h) => h.toLowerCase());
  for (const h of allowedHosts) {
    if (h.includes('*')) throw new Error(`MCP_ALLOWED_HOSTS: wildcards are not allowed ("${h}"). List each hostname exactly.`);
    if (!/^(\[[0-9a-f:.]+\]|[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)*)$/.test(h)) {
      throw new Error(`MCP_ALLOWED_HOSTS: "${h}" is not a plain hostname. Use names like localhost, 127.0.0.1, abc.ngrok-free.dev (no port, no scheme, no path).`);
    }
  }
  if (!allowedHosts.length) throw new Error('MCP_ALLOWED_HOSTS must list at least one hostname (e.g. localhost,127.0.0.1).');
  if (e.MCP_PUBLIC_URL) {
    let pub;
    try { pub = new URL(e.MCP_PUBLIC_URL); } catch { throw new Error('MCP_PUBLIC_URL must be a full URL, e.g. https://abc.ngrok-free.dev/mcp'); }
    if (pub.protocol !== 'https:') throw new Error('MCP_PUBLIC_URL must use https.');
    if (!allowedHosts.includes(pub.hostname)) throw new Error(`MCP_PUBLIC_URL host "${pub.hostname}" must also be listed in MCP_ALLOWED_HOSTS.`);
  }
  const oauthMode = e.MCP_OAUTH_MODE || (e.MCP_OAUTH_ISSUER ? 'external' : 'off');
  if (oauthMode === 'external') {
    if (!e.MCP_OAUTH_ISSUER || !e.MCP_OAUTH_AUDIENCE) throw new Error('MCP_OAUTH_MODE=external needs MCP_OAUTH_ISSUER and MCP_OAUTH_AUDIENCE.');
  } else if (e.MCP_OAUTH_ISSUER || e.MCP_OAUTH_AUDIENCE) {
    throw new Error(`MCP_OAUTH_ISSUER / MCP_OAUTH_AUDIENCE are only used with MCP_OAUTH_MODE=external (current mode: ${oauthMode}). Leave them empty.`);
  }
  if (oauthMode === 'builtin' && !e.MCP_PUBLIC_URL) {
    throw new Error('MCP_OAUTH_MODE=builtin needs MCP_PUBLIC_URL, the public https URL of /mcp (e.g. https://abc.ngrok-free.dev/mcp).');
  }
  // Canonical resource identifier: exactly what ChatGPT sends as `resource` and what tokens carry as `aud`.
  const publicUrl = (e.MCP_PUBLIC_URL || `http://${e.MCP_HOST}:${e.MCP_PORT}/mcp`).replace(/\/+$/, '');
  const oauthIssuer = oauthMode === 'builtin' ? new URL(publicUrl).origin : e.MCP_OAUTH_ISSUER;
  const allowedOrigins = list(e.MCP_ALLOWED_ORIGINS);
  for (const o of allowedOrigins) {
    let u = null;
    try { u = new URL(o); } catch { /* reported below */ }
    if (o.includes('*') || o === 'null' || !u || !['http:', 'https:'].includes(u.protocol) || u.origin !== o) {
      throw new Error(`MCP_ALLOWED_ORIGINS: "${o}" must be an exact origin like https://abc.ngrok-free.dev (scheme + host [+ port], no path, no trailing slash, no wildcard).`);
    }
  }
  // The sign-in form posts back to this server from its own public origin.
  if (oauthMode === 'builtin' && !allowedOrigins.includes(oauthIssuer)) allowedOrigins.push(oauthIssuer);
  const oauthRedirectAllowList = list(e.MCP_OAUTH_ALLOWED_REDIRECT_URIS);
  for (const r of oauthRedirectAllowList) {
    let u;
    try { u = new URL(r); } catch { throw new Error(`MCP_OAUTH_ALLOWED_REDIRECT_URIS: "${r}" is not a URL`); }
    const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(u.hostname);
    if (r.includes('*') || (u.protocol !== 'https:' && !(u.protocol === 'http:' && loopback))) {
      throw new Error(`MCP_OAUTH_ALLOWED_REDIRECT_URIS: "${r}" must be https (http only for localhost) and contain no wildcard.`);
    }
  }
  return {
    ...e,
    allowedHosts,
    allowedOrigins,
    oauthMode,
    oauthEnabled: oauthMode !== 'off',
    oauthIssuer,
    oauthScopes: list(e.MCP_OAUTH_SCOPES),
    oauthRedirectAllowList,
    oauthStateDir: e.MCP_OAUTH_STATE_DIR || join(MCP_ROOT, '.oauth'),
    publicUrl,
    version: '1.0.0',
  };
}

export const env = loadEnv();

