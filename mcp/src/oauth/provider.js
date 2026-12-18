// Built-in OAuth 2.1 authorization server for ChatGPT, using the MCP SDK's endpoint handlers
// (authorize / token / register / revoke, PKCE S256 checked by the SDK) and TalentPool member logins.
// The member database is only read: passwords are checked with the existing bcrypt hashes and nothing is written.
import { SignJWT, jwtVerify } from 'jose';
import {
  InvalidClientMetadataError, InvalidGrantError, InvalidScopeError, InvalidTargetError, InvalidTokenError,
} from '@modelcontextprotocol/sdk/server/auth/errors.js';
import { env } from '../config/env.js';
import { Member } from '../models.js';
import { findOne } from '../utils/db.js';
import { audit } from '../utils/audit.js';
import { makePrincipal } from '../middleware/permissions.js';
import { OAuthStateStore, randomToken } from './store.js';
import { loginPage } from './loginPage.js';

const PENDING_TTL_MS = 10 * 60_000;
const CODE_TTL_MS = 5 * 60_000;
const MAX_LOGIN_ATTEMPTS = 5;
const MAX_CLIENTS = 100;
const ACTIVE = (m) => m && m.isActive !== false && m.status === 'ACTIVE';

/** Redirect URIs a client may register: exact entries, or prefixes for entries ending in "/". */
export const redirectAllowed = (uri) => {
  let u;
  try { u = new URL(uri); } catch { return false; }
  if (u.hash || u.username || u.password) return false;
  return env.oauthRedirectAllowList.some((rule) => (rule.endsWith('/') ? uri.startsWith(rule) && uri.length > rule.length && !uri.slice(rule.length).includes('..') : uri === rule));
};

const sameResource = (a, b) => String(a).replace(/\/$/, '') === String(b).replace(/\/$/, '');

export class TalentPoolOAuthProvider {
  constructor(store = new OAuthStateStore(env.oauthStateDir)) {
    this.store = store;
    const self = this;
    this.clientsStore = {
      async getClient(id) { return self.store.getClient(String(id)); },
      async registerClient(info) {
        if (self.store.clientCount() >= MAX_CLIENTS) throw new InvalidClientMetadataError('Client registration limit reached');
        const uris = info.redirect_uris || [];
        if (!uris.length) throw new InvalidClientMetadataError('redirect_uris is required');
        const bad = uris.find((u) => !redirectAllowed(String(u)));
        if (bad) throw new InvalidClientMetadataError(`redirect_uri is not allowed by this server: ${String(bad).slice(0, 200)}`);
        const grants = info.grant_types || ['authorization_code', 'refresh_token'];
        if (grants.some((g) => !['authorization_code', 'refresh_token'].includes(g))) throw new InvalidClientMetadataError('Only authorization_code and refresh_token grants are supported');
        const clean = { ...info, client_name: String(info.client_name || 'OAuth client').slice(0, 100), grant_types: grants };
        audit({ event: 'oauth_client_registered', client: clean.client_id, name: clean.client_name, redirects: uris.length });
        return self.store.putClient(clean);
      },
    };
  }

  scopesFor(requested) {
    const scopes = requested?.length ? requested : env.oauthScopes;
    const unknown = scopes.filter((s) => !env.oauthScopes.includes(s));
    if (unknown.length) throw new InvalidScopeError(`Unsupported scope: ${unknown.join(' ')}. Supported: ${env.oauthScopes.join(' ')}`);
    return [...new Set(scopes)];
  }

  checkResource(resource) {
    if (resource && !sameResource(resource.href, env.publicUrl)) throw new InvalidTargetError(`This authorization server only issues tokens for ${env.publicUrl}`);
    return env.publicUrl;
  }

  /** Called by the SDK's /authorize handler after client_id, redirect_uri and PKCE parameters are validated. */
  async authorize(client, params, res) {
    const scopes = this.scopesFor(params.scopes);
    const resource = this.checkResource(params.resource);
    const id = randomToken(24);
    this.store.prune();
    this.store.pending.set(id, {
      clientId: client.client_id, clientName: client.client_name, redirectUri: params.redirectUri,
      codeChallenge: params.codeChallenge, state: params.state, scopes, resource, attempts: 0, exp: Date.now() + PENDING_TTL_MS,
    });
    this.renderLogin(res, id);
  }

  renderLogin(res, requestId, error = '') {
    const p = this.store.pending.get(requestId);
    const redirectOrigin = p ? new URL(p.redirectUri).origin : '';
    res.status(error ? 401 : 200);
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Security-Policy', `default-src 'none'; style-src 'unsafe-inline'; img-src 'self' data:; form-action 'self' ${redirectOrigin}; frame-ancestors 'none'; base-uri 'none'`);
    res.setHeader('X-Frame-Options', 'DENY');
    // helmet's default "no-referrer" makes browsers send `Origin: null` on the form POST, which the Origin check
    // (correctly) refuses. "same-origin" keeps the real Origin for our own POST and still sends no Referer to
    // other sites, so the authorization code in the final redirect never leaks through a Referer header.
    res.setHeader('Referrer-Policy', 'same-origin');
    res.type('html').send(loginPage({ requestId, clientName: p?.clientName, scopes: p?.scopes || [], error }));
  }

  redirectWith(pending, params) {
    const u = new URL(pending.redirectUri);
    for (const [k, v] of Object.entries(params)) if (v !== undefined) u.searchParams.set(k, v);
    if (pending.state !== undefined) u.searchParams.set('state', pending.state);
    u.searchParams.set('iss', env.oauthIssuer);
    return u.href;
  }

  /** POST /oauth/login: checks the TalentPool login, then redirects back to the client with a one-time code. */
  async handleLogin(req, res) {
    const requestId = String(req.body?.request_id || '');
    const pending = this.store.pending.get(requestId);
    if (!pending || pending.exp < Date.now()) {
      this.store.pending.delete(requestId);
      return res.status(400).type('html').send(loginPage({ expired: true }));
    }
    if (req.body?.action === 'deny') {
      this.store.pending.delete(requestId);
      audit({ event: 'oauth_denied', client: pending.clientId });
      return res.redirect(303, this.redirectWith(pending, { error: 'access_denied', error_description: 'The user declined access' }));
    }
    const login = typeof req.body?.username === 'string' ? req.body.username.trim().slice(0, 200) : '';
    const password = typeof req.body?.password === 'string' ? req.body.password.slice(0, 200) : '';
    if (!login || !password) return this.renderLogin(res, requestId, 'Enter your TalentPool username or email and password.');

    // Same rule as the website login (AuthService.login): username or email, bcrypt password, active account.
    const member = await Member.findOne({ $or: [{ username: login }, { email: login }] }).maxTimeMS(env.MCP_QUERY_TIMEOUT_MS);
    const valid = member ? await member.comparePassword(password) : false;
    if (!valid || !ACTIVE(member)) {
      pending.attempts += 1;
      audit({ event: 'oauth_login_failed', client: pending.clientId, reason: valid ? 'inactive' : 'bad_credentials', attempts: pending.attempts });
      if (pending.attempts >= MAX_LOGIN_ATTEMPTS) {
        this.store.pending.delete(requestId);
        return res.redirect(303, this.redirectWith(pending, { error: 'access_denied', error_description: 'Too many failed sign-in attempts' }));
      }
      return this.renderLogin(res, requestId, valid ? 'This account is inactive. Please contact your administrator.' : 'Invalid username or password.');
    }

    this.store.pending.delete(requestId);
    const code = randomToken(32);
    this.store.codes.set(code, {
      clientId: pending.clientId, redirectUri: pending.redirectUri, codeChallenge: pending.codeChallenge,
      scopes: pending.scopes, resource: pending.resource, memberId: String(member._id), exp: Date.now() + CODE_TTL_MS,
    });
    audit({ event: 'oauth_login_ok', client: pending.clientId, member: String(member._id), role: member.role });
    return res.redirect(303, this.redirectWith(pending, { code }));
  }

  async challengeForAuthorizationCode(client, code) {
    const c = this.store.codes.get(code);
    if (!c || c.clientId !== client.client_id || c.exp < Date.now()) throw new InvalidGrantError('Invalid or expired authorization code');
    return c.codeChallenge;
  }

  async exchangeAuthorizationCode(client, code, _verifier, redirectUri, resource) {
    const c = this.store.codes.get(code);
    this.store.codes.delete(code); // one-time use, even if a later check fails
    if (!c || c.clientId !== client.client_id || c.exp < Date.now()) throw new InvalidGrantError('Invalid or expired authorization code');
    if (redirectUri !== undefined && redirectUri !== c.redirectUri) throw new InvalidGrantError('redirect_uri does not match the authorization request');
    if (resource && !sameResource(resource.href, c.resource)) throw new InvalidTargetError('resource does not match the authorization request');
    const member = await this.loadMember(c.memberId);
    if (!member) throw new InvalidGrantError('The TalentPool account is no longer active');
    return this.issueTokens({ client, member, scopes: c.scopes, resource: c.resource, family: randomToken(12) });
  }

  async exchangeRefreshToken(client, refreshToken, scopes, resource) {
    const { rec, reused } = this.store.takeRefresh(refreshToken);
    if (reused) { audit({ event: 'oauth_refresh_reuse_detected', client: client.client_id }); throw new InvalidGrantError('Refresh token was already used'); }
    if (!rec || rec.clientId !== client.client_id || rec.exp < Date.now() / 1000) throw new InvalidGrantError('Invalid or expired refresh token');
    if (resource && !sameResource(resource.href, rec.resource)) throw new InvalidTargetError('resource does not match the original grant');
    const narrowed = scopes?.length ? scopes : rec.scopes;
    if (narrowed.some((s) => !rec.scopes.includes(s))) throw new InvalidScopeError('Cannot widen scopes on refresh');
    const member = await this.loadMember(rec.memberId);
    if (!member) throw new InvalidGrantError('The TalentPool account is no longer active');
    return this.issueTokens({ client, member, scopes: narrowed, resource: rec.resource, family: rec.family });
  }

  async issueTokens({ client, member, scopes, resource, family }) {
    const { privateKey, kid } = await this.store.signingKey();
    const now = Math.floor(Date.now() / 1000);
    const accessToken = await new SignJWT({ scope: scopes.join(' '), client_id: client.client_id, role: member.role })
      .setProtectedHeader({ alg: 'ES256', typ: 'at+jwt', kid })
      .setIssuer(env.oauthIssuer).setAudience(resource).setSubject(String(member._id))
      .setIssuedAt(now).setNotBefore(now).setExpirationTime(now + env.MCP_OAUTH_ACCESS_TOKEN_TTL).setJti(randomToken(12))
      .sign(privateKey);
    const refreshToken = randomToken(32);
    this.store.putRefresh(refreshToken, { clientId: client.client_id, memberId: String(member._id), scopes, resource, family, exp: now + env.MCP_OAUTH_REFRESH_TOKEN_TTL });
    return { access_token: accessToken, token_type: 'Bearer', expires_in: env.MCP_OAUTH_ACCESS_TOKEN_TTL, refresh_token: refreshToken, scope: scopes.join(' ') };
  }

  async revokeToken(_client, request) {
    this.store.revokeRefresh(String(request.token || ''));
  }

  async loadMember(id) {
    const m = await findOne(Member, { _id: id }, { role: 1, status: 1, isActive: 1, username: 1 });
    return ACTIVE(m) ? m : null;
  }

  /**
   * Resource-server check for every MCP request: signature (our ES256 key), typ, issuer, audience = this MCP URL,
   * expiry/not-before, required scope, and that the member is still ACTIVE with the role read from the database now.
   */
  async verifyAccessToken(token) {
    const { publicKey } = await this.store.signingKey();
    let payload;
    try {
      ({ payload } = await jwtVerify(token, publicKey, { issuer: env.oauthIssuer, audience: env.publicUrl, typ: 'at+jwt', algorithms: ['ES256'] }));
    } catch {
      throw new InvalidTokenError('Invalid or expired access token');
    }
    const scopes = String(payload.scope || '').split(' ').filter(Boolean);
    if (!env.oauthScopes.every((s) => scopes.includes(s))) throw new InvalidTokenError('Token is missing the required scope');
    const member = await this.loadMember(String(payload.sub));
    if (!member) throw new InvalidTokenError('The TalentPool account is no longer active');
    return {
      token: 'redacted', clientId: String(payload.client_id || ''), scopes, expiresAt: payload.exp, resource: new URL(env.publicUrl),
      extra: { principal: makePrincipal({ id: `member:${payload.sub}`, role: member.role, source: 'oauth' }) },
    };
  }
}
