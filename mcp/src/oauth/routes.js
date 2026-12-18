import express from 'express';
import { rateLimit } from 'express-rate-limit';
import { authorizationHandler } from '@modelcontextprotocol/sdk/server/auth/handlers/authorize.js';
import { tokenHandler } from '@modelcontextprotocol/sdk/server/auth/handlers/token.js';
import { clientRegistrationHandler } from '@modelcontextprotocol/sdk/server/auth/handlers/register.js';
import { revocationHandler } from '@modelcontextprotocol/sdk/server/auth/handlers/revoke.js';
import { metadataHandler } from '@modelcontextprotocol/sdk/server/auth/handlers/metadata.js';
import { env } from '../config/env.js';
import { oauthProvider } from './index.js';
import { logError } from '../utils/audit.js';

// Requests arrive through ngrok/cloudflared with X-Forwarded-For while `trust proxy` stays off on purpose,
// so express-rate-limit's proxy-header warning does not apply here.
const rl = (extra = {}) => ({ validate: { xForwardedForHeader: false }, ...extra });

export const protectedResourceMetadata = () => ({
  resource: env.publicUrl,
  authorization_servers: [env.oauthIssuer],
  scopes_supported: env.oauthScopes,
  bearer_methods_supported: ['header'],
  resource_name: 'TalentPool AI (read-only)',
});

export const authorizationServerMetadata = () => {
  const at = (p) => `${env.oauthIssuer}${p}`;
  return {
    issuer: env.oauthIssuer,
    authorization_endpoint: at('/authorize'),
    token_endpoint: at('/token'),
    registration_endpoint: at('/register'),
    revocation_endpoint: at('/revoke'),
    response_types_supported: ['code'],
    response_modes_supported: ['query'],
    grant_types_supported: ['authorization_code', 'refresh_token'],
    code_challenge_methods_supported: ['S256'],
    token_endpoint_auth_methods_supported: ['client_secret_post', 'none'],
    revocation_endpoint_auth_methods_supported: ['client_secret_post', 'none'],
    scopes_supported: env.oauthScopes,
    client_id_metadata_document_supported: false,
    // `iss` is added to our success and login-error redirects, but the SDK's parameter-validation redirects do not
    // include it, so issuer identification (RFC 9207) is not advertised. ChatGPT then uses its callback-ID redirect URI.
    authorization_response_iss_parameter_supported: false,
  };
};

/** Discovery documents. Served for every OAuth mode; 404 only when OAuth is off. */
export function discoveryRouter() {
  const router = express.Router();
  const prm = (req, res, next) => (env.oauthEnabled ? metadataHandler(protectedResourceMetadata())(req, res, next) : res.status(404).json({ error: 'OAuth is not configured (set MCP_OAUTH_MODE=builtin and MCP_PUBLIC_URL)' }));
  // RFC 9728: path-specific URL for the /mcp resource, plus the root form that some clients request first
  router.use('/.well-known/oauth-protected-resource/mcp', prm);
  router.use('/.well-known/oauth-protected-resource', prm);
  if (env.oauthMode === 'builtin') {
    const asm = metadataHandler(authorizationServerMetadata());
    router.use('/.well-known/oauth-authorization-server', asm);
  }
  return router;
}

/** Authorization server endpoints (built-in mode only). Handlers come from the MCP SDK. */
export function authorizationServerRouter() {
  const router = express.Router();
  if (env.oauthMode !== 'builtin') return router;
  const provider = oauthProvider;
  router.use('/authorize', authorizationHandler({ provider, rateLimit: rl({ windowMs: 15 * 60_000, max: 100 }) }));
  router.use('/token', tokenHandler({ provider, rateLimit: rl({ windowMs: 15 * 60_000, max: 100 }) }));
  router.use('/register', clientRegistrationHandler({ clientsStore: provider.clientsStore, clientSecretExpirySeconds: 0, rateLimit: rl({ windowMs: 60 * 60_000, max: 20 }) }));
  router.use('/revoke', revocationHandler({ provider, rateLimit: rl({ windowMs: 15 * 60_000, max: 50 }) }));
  router.post(
    '/oauth/login',
    rateLimit({ windowMs: 15 * 60_000, limit: 30, standardHeaders: false, legacyHeaders: false, ...rl(), handler: (_q, res) => res.status(429).type('text').send('Too many sign-in attempts. Please wait 15 minutes.') }),
    express.urlencoded({ extended: false, limit: '10kb' }),
    async (req, res) => {
      try { await provider.handleLogin(req, res); } catch (err) {
        logError('oauth login failed', err);
        res.status(500).type('text').send('Sign-in failed because of a server error. Please try again.');
      }
    },
  );
  return router;
}
