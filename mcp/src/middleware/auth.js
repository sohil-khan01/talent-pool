import { createHash, timingSafeEqual } from 'node:crypto';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { env, ROLES } from '../config/env.js';
import { makePrincipal } from './permissions.js';
import { audit } from '../utils/audit.js';
import { databaseName } from '../config/database.js';
import { SYNTHETIC_DB } from '../config/syntheticDb.js';
import { isDirectLocalRequest } from './hostOrigin.js';
import { oauthProvider } from '../oauth/index.js';

/** Anonymous access exists only for the synthetic demo database; checked on every request, not just at startup. */
export const anonymousAllowed = () => env.MCP_ALLOW_ANONYMOUS_SYNTHETIC && databaseName() === SYNTHETIC_DB;

const digest = (s) => createHash('sha256').update(s).digest();
const safeEqual = (a, b) => timingSafeEqual(digest(a), digest(b));

let jwks;
const getJwks = () => {
  if (!jwks) {
    const uri = env.MCP_OAUTH_JWKS_URI || `${env.MCP_OAUTH_ISSUER.replace(/\/$/, '')}/.well-known/jwks.json`;
    jwks = createRemoteJWKSet(new URL(uri));
  }
  return jwks;
};

/**
 * Returns a principal or null. Never throws for bad credentials.
 * The development token is accepted only for direct local requests (local: true); through ngrok, Cloudflare
 * or any other tunnel/proxy only OAuth tokens (or anonymous synthetic-demo access) can work.
 */
export async function verifyBearer(token, { local = false } = {}) {
  if (!token) return null;
  if (env.MCP_DEV_TOKEN && safeEqual(token, env.MCP_DEV_TOKEN)) {
    if (!local) return { rejected: 'dev_token_remote' };
    return makePrincipal({ id: 'dev-token', role: env.MCP_DEV_ROLE, source: 'dev-token' });
  }
  if (env.oauthMode === 'builtin' && token.split('.').length === 3) {
    try {
      const info = await oauthProvider.verifyAccessToken(token);
      return info.extra.principal;
    } catch { return { rejected: 'invalid_token' }; }
  }
  if (env.oauthMode === 'external' && token.split('.').length === 3) {
    try {
      const { payload } = await jwtVerify(token, getJwks(), { issuer: env.MCP_OAUTH_ISSUER, audience: env.MCP_OAUTH_AUDIENCE });
      if (env.MCP_OAUTH_REQUIRED_SCOPE && !String(payload.scope || '').split(' ').includes(env.MCP_OAUTH_REQUIRED_SCOPE)) return null;
      const claim = payload[env.MCP_OAUTH_ROLE_CLAIM];
      const role = ROLES.includes(claim) ? claim : null; // no recognised role => no permissions (never defaults to admin)
      return makePrincipal({ id: String(payload.sub || 'oauth-user'), role: role || 'NONE', source: 'oauth' });
    } catch { return null; }
  }
  return null;
}

/** RFC 9728 path-specific metadata URL for the /mcp resource, e.g. https://host/.well-known/oauth-protected-resource/mcp */
export const resourceMetadataUrl = () => {
  const u = new URL(env.publicUrl);
  return `${u.origin}/.well-known/oauth-protected-resource${u.pathname === '/' ? '' : u.pathname}`;
};

const challenge = (error) => {
  if (!env.oauthEnabled) return 'Bearer';
  const parts = [`resource_metadata="${resourceMetadataUrl()}"`, `scope="${env.oauthScopes.join(' ')}"`];
  if (error) parts.unshift(`error="${error}"`, `error_description="${error === 'invalid_token' ? 'The access token is invalid or expired' : 'Sign in to TalentPool AI to continue'}"`);
  return `Bearer ${parts.join(', ')}`;
};

export function authenticate(req, res, next) {
  const m = /^Bearer\s+(\S+)$/i.exec(req.headers.authorization || '');
  const local = isDirectLocalRequest(req);
  verifyBearer(m?.[1], { local }).then((result) => {
    const rejected = result?.rejected;
    const found = rejected ? null : result;
    if (rejected === 'dev_token_remote') audit({ event: 'dev_token_rejected_remote', ip: req.ip, path: req.path });
    const principal = found || (!m && anonymousAllowed() ? makePrincipal({ id: 'anonymous-synthetic', role: env.MCP_ANONYMOUS_ROLE, source: 'anonymous' }) : null);
    if (!principal) {
      audit({ event: 'auth_failed', ip: req.ip, path: req.path, via: local ? 'local' : 'tunnel_or_proxy', reason: rejected || (m ? 'unknown_token' : 'no_token') });
      res.set('WWW-Authenticate', challenge(m ? 'invalid_token' : null));
      return res.status(401).json({ jsonrpc: '2.0', error: { code: -32001, message: 'Unauthorized' }, id: null });
    }
    req.principal = principal;
    // The MCP transport forwards req.auth to tool callbacks as extra.authInfo.
    req.auth = { token: 'redacted', clientId: principal.id, scopes: [], extra: { principal } };
    next();
  }).catch(next);
}
