// End-to-end test of the built-in OAuth 2.1 authorization server against the SYNTHETIC database,
// with requests arriving the way a tunnel delivers them (public Host header + X-Forwarded-For).
import { PUBLIC_HOST, PUBLIC_URL, ISSUER, LOGIN_PASSWORD } from './oauthBuiltinSetup.js';
import { TOKEN } from './setup.js';
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { request } from 'node:http';
import { createHash, randomBytes } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { rmSync } from 'node:fs';
import { SignJWT, generateKeyPair } from 'jose';
import { env } from '../src/config/env.js';
import { connectDatabase, disconnectDatabase } from '../src/config/database.js';
import { SYNTHETIC_DB, syntheticUri } from '../src/config/syntheticDb.js';
import { createApp } from '../src/app.js';
import { Candidate, Member } from '../src/models.js';

let http; let port;
const REDIRECT = 'https://chatgpt.com/connector/oauth/test-callback-123';
const TUNNEL = { Host: PUBLIC_HOST, 'X-Forwarded-For': '203.0.113.7', 'X-Forwarded-Proto': 'https' };

const call = (method, path, { headers = {}, body, form, json } = {}) => new Promise((resolve, reject) => {
  let payload = body;
  const h = Object.fromEntries(Object.entries({ ...TUNNEL, ...headers }).filter(([, v]) => v !== undefined));
  if (form) { payload = new URLSearchParams(form).toString(); h['content-type'] = 'application/x-www-form-urlencoded'; }
  if (json) { payload = JSON.stringify(json); h['content-type'] = 'application/json'; }
  const r = request({ host: '127.0.0.1', port, path, method, headers: h }, (res) => {
    let d = '';
    res.on('data', (c) => (d += c));
    res.on('end', () => { let j = null; try { j = JSON.parse(d); } catch { /* html */ } resolve({ status: res.statusCode, headers: res.headers, text: d, json: j }); });
  });
  r.on('error', reject);
  r.end(payload);
});

const pkce = () => {
  const verifier = randomBytes(32).toString('base64url');
  return { verifier, challenge: createHash('sha256').update(verifier).digest('base64url') };
};
const rpc = (token, method, params = {}, headers = {}) => call('POST', '/mcp', {
  headers: { accept: 'application/json, text/event-stream', ...(token ? { authorization: `Bearer ${token}` } : {}), ...headers },
  json: { jsonrpc: '2.0', id: 1, method, params },
});
const tool = async (token, name, args = {}) => (await rpc(token, 'tools/call', { name, arguments: args })).json?.result?.structuredContent;

let client;
const authorizeUrl = (p, extra = {}) => `/authorize?${new URLSearchParams({
  response_type: 'code', client_id: client.client_id, redirect_uri: REDIRECT, code_challenge: p.challenge,
  code_challenge_method: 'S256', state: 'st-42', scope: 'tpms.read', resource: PUBLIC_URL, ...extra,
})}`;
const requestIdOf = (html) => /name="request_id" value="([^"]+)"/.exec(html)?.[1];
const login = (requestId, username, password, extra = {}) => call('POST', '/oauth/login', { headers: { Origin: ISSUER }, form: { request_id: requestId, username, password, action: 'allow', ...extra } });
const tokenRequest = (form) => call('POST', '/token', { form: { client_id: client.client_id, client_secret: client.client_secret, ...form } });

/** Runs the whole browser part of the flow and returns { code, verifier }. */
const getCode = async (username = 'demo.recruiter') => {
  const p = pkce();
  const page = await call('GET', authorizeUrl(p));
  assert.equal(page.status, 200, page.text.slice(0, 200));
  const res = await login(requestIdOf(page.text), username, LOGIN_PASSWORD);
  assert.equal(res.status, 303, res.text.slice(0, 200));
  const loc = new URL(res.headers.location);
  return { code: loc.searchParams.get('code'), verifier: p.verifier, loc };
};

before(async () => {
  execFileSync(process.execPath, [fileURLToPath(new URL('../scripts/seedSynthetic.js', import.meta.url))], { stdio: 'pipe', timeout: 120000 });
  assert.equal(await connectDatabase(syntheticUri()), SYNTHETIC_DB);
  http = createApp().listen(0, '127.0.0.1');
  await new Promise((r) => http.once('listening', r));
  port = http.address().port;
});
after(async () => {
  if (http) await new Promise((r) => http.close(r));
  await disconnectDatabase();
  rmSync(env.oauthStateDir, { recursive: true, force: true });
});

test('discovery: health, protected resource metadata (root and /mcp), authorization server metadata', async () => {
  assert.equal((await call('GET', '/health')).status, 200);
  for (const path of ['/.well-known/oauth-protected-resource', '/.well-known/oauth-protected-resource/mcp']) {
    const r = await call('GET', path);
    assert.equal(r.status, 200, path);
    assert.equal(r.json.resource, PUBLIC_URL);
    assert.deepEqual(r.json.authorization_servers, [ISSUER]);
    assert.deepEqual(r.json.scopes_supported, ['tpms.read']);
  }
  const as = (await call('GET', '/.well-known/oauth-authorization-server')).json;
  assert.equal(as.issuer, ISSUER);
  assert.equal(as.authorization_endpoint, `${ISSUER}/authorize`);
  assert.equal(as.token_endpoint, `${ISSUER}/token`);
  assert.equal(as.registration_endpoint, `${ISSUER}/register`);
  assert.deepEqual(as.code_challenge_methods_supported, ['S256']);
  assert.ok(as.token_endpoint_auth_methods_supported.includes('client_secret_post'));
  assert.deepEqual(as.grant_types_supported, ['authorization_code', 'refresh_token']);
});

test('unauthenticated MCP request gets a 401 challenge pointing at the metadata', async () => {
  const r = await rpc(null, 'tools/list');
  assert.equal(r.status, 401);
  assert.match(r.headers['www-authenticate'], /^Bearer resource_metadata="https:\/\/tunnel\.test\.example\/\.well-known\/oauth-protected-resource\/mcp", scope="tpms\.read"$/);
  const bad = await rpc('not.a.jwt', 'tools/list');
  assert.equal(bad.status, 401);
  assert.match(bad.headers['www-authenticate'], /error="invalid_token"/);
});

test('dynamic client registration accepts ChatGPT redirect URIs only', async () => {
  const evil = await call('POST', '/register', { json: { client_name: 'x', redirect_uris: ['https://evil.example/cb'] } });
  assert.equal(evil.status, 400);
  const sneaky = await call('POST', '/register', { json: { client_name: 'x', redirect_uris: ['https://chatgpt.com.evil.example/connector/oauth/1'] } });
  assert.equal(sneaky.status, 400);
  const r = await call('POST', '/register', { json: { client_name: 'ChatGPT', redirect_uris: [REDIRECT], token_endpoint_auth_method: 'client_secret_post', grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'] } });
  assert.equal(r.status, 201, r.text);
  assert.ok(r.json.client_id && r.json.client_secret);
  client = r.json;
});

test('authorize validates PKCE method, resource and scope; login page has no credentials prefilled', async () => {
  const p = pkce();
  const plain = await call('GET', authorizeUrl(p, { code_challenge_method: 'plain' }));
  assert.equal(plain.status, 302);
  assert.equal(new URL(plain.headers.location).searchParams.get('error'), 'invalid_request');
  const wrongRes = await call('GET', authorizeUrl(p, { resource: 'https://other.example/mcp' }));
  assert.equal(new URL(wrongRes.headers.location).searchParams.get('error'), 'invalid_target');
  const wrongScope = await call('GET', authorizeUrl(p, { scope: 'tpms.write' }));
  assert.equal(new URL(wrongScope.headers.location).searchParams.get('error'), 'invalid_scope');
  const unregistered = await call('GET', authorizeUrl(p, { redirect_uri: 'https://chatgpt.com/connector/oauth/other' }));
  assert.equal(unregistered.status, 400, 'unregistered redirect_uri is not redirected to');
  const page = await call('GET', authorizeUrl(p));
  assert.equal(page.status, 200);
  assert.match(page.headers['content-security-policy'], /form-action 'self' https:\/\/chatgpt\.com/);
  assert.match(page.headers['content-security-policy'], /frame-ancestors 'none'/);
  // Root cause of the live 403: "no-referrer" makes browsers send `Origin: null` on the form POST.
  assert.equal(page.headers['referrer-policy'], 'same-origin');
  assert.doesNotMatch(page.text, /name="referrer"/);
  assert.ok(requestIdOf(page.text));
});

test('login: wrong password, inactive account and foreign Origin are refused; nothing is written', async () => {
  const before = await Member.findOne({ username: 'demo.recruiter' }).lean();
  const p = pkce();
  const id = requestIdOf((await call('GET', authorizeUrl(p))).text);
  const wrong = await login(id, 'demo.recruiter', 'wrong-password');
  assert.equal(wrong.status, 401);
  assert.match(wrong.text, /Invalid username or password/);
  const inactive = await login(id, 'demo.inactive', LOGIN_PASSWORD);
  assert.equal(inactive.status, 401);
  assert.match(inactive.text, /inactive/);
  const csrf = await call('POST', '/oauth/login', { headers: { Origin: 'https://evil.example' }, form: { request_id: id, username: 'demo.recruiter', password: LOGIN_PASSWORD } });
  assert.equal(csrf.status, 403);
  const nullOrigin = await call('POST', '/oauth/login', { headers: { Origin: 'null' }, form: { request_id: id, username: 'demo.recruiter', password: LOGIN_PASSWORD } });
  assert.equal(nullOrigin.status, 403, '"null" origin is never trusted');
  // Operator-style keys are not parsed into objects (extended: false), so no NoSQL operator reaches the query.
  const injection = await call('POST', '/oauth/login', { headers: { Origin: ISSUER, 'content-type': 'application/x-www-form-urlencoded' }, body: `request_id=${id}&username[$ne]=x&password[$ne]=x` });
  assert.equal(injection.status, 401);
  assert.doesNotMatch(injection.headers.location || '', /code=/);
  const after = await Member.findOne({ username: 'demo.recruiter' }).lean();
  assert.equal(String(after.lastLogin), String(before.lastLogin), 'login must not write to the database');
});

test('full flow: login -> code (state + iss echoed) -> token (PKCE S256) -> MCP tools with the member role', async () => {
  const { code, verifier, loc } = await getCode('demo.recruiter');
  assert.equal(loc.origin + loc.pathname, REDIRECT);
  assert.equal(loc.searchParams.get('state'), 'st-42');
  assert.equal(loc.searchParams.get('iss'), ISSUER);

  const badVerifier = await tokenRequest({ grant_type: 'authorization_code', code, code_verifier: pkce().verifier, redirect_uri: REDIRECT, resource: PUBLIC_URL });
  assert.equal(badVerifier.status, 400);
  assert.equal(badVerifier.json.error, 'invalid_grant');
  const badSecret = await call('POST', '/token', { form: { client_id: client.client_id, client_secret: 'nope', grant_type: 'authorization_code', code, code_verifier: verifier } });
  assert.equal(badSecret.status, 400);

  const tok = await tokenRequest({ grant_type: 'authorization_code', code, code_verifier: verifier, redirect_uri: REDIRECT, resource: PUBLIC_URL });
  assert.equal(tok.status, 200, tok.text);
  assert.equal(tok.json.token_type, 'Bearer');
  assert.equal(tok.json.scope, 'tpms.read');
  assert.ok(tok.json.expires_in > 0 && tok.json.refresh_token);
  const replay = await tokenRequest({ grant_type: 'authorization_code', code, code_verifier: verifier, redirect_uri: REDIRECT });
  assert.equal(replay.json.error, 'invalid_grant', 'authorization codes are single-use');

  const claims = JSON.parse(Buffer.from(tok.json.access_token.split('.')[1], 'base64url').toString());
  assert.equal(claims.iss, ISSUER);
  assert.equal(claims.aud, PUBLIC_URL);
  assert.equal(claims.role, 'RECRUITER');

  const list = await rpc(tok.json.access_token, 'tools/list');
  assert.equal(list.status, 200);
  assert.equal(list.json.result.tools.length, 81);
  const total = await tool(tok.json.access_token, 'get_total_candidates');
  assert.equal(total.data.total, await Candidate.countDocuments());
  assert.equal((await tool(tok.json.access_token, 'get_daily_recruitment_report')).error.code, 'FORBIDDEN', 'RECRUITER role has no reports');
  const someone = (await tool(tok.json.access_token, 'get_candidates', { limit: 1 })).data.candidates[0].candidateId;
  assert.equal((await tool(tok.json.access_token, 'get_candidate_details', { candidateId: someone, includeContact: true })).error.code, 'FORBIDDEN');
});

test('role comes from the TalentPool member: ADMIN login can use admin-only tools', async () => {
  const { code, verifier } = await getCode('demo.admin@example.com'); // email works like on the website
  const tok = (await tokenRequest({ grant_type: 'authorization_code', code, code_verifier: verifier, redirect_uri: REDIRECT, resource: PUBLIC_URL })).json;
  assert.equal((await tool(tok.access_token, 'get_daily_recruitment_report')).success, true);
});

test('refresh tokens rotate; reusing an old one revokes the whole family', async () => {
  const { code, verifier } = await getCode();
  const first = (await tokenRequest({ grant_type: 'authorization_code', code, code_verifier: verifier, redirect_uri: REDIRECT, resource: PUBLIC_URL })).json;
  const second = await tokenRequest({ grant_type: 'refresh_token', refresh_token: first.refresh_token, resource: PUBLIC_URL });
  assert.equal(second.status, 200, second.text);
  assert.notEqual(second.json.refresh_token, first.refresh_token);
  assert.equal((await rpc(second.json.access_token, 'tools/list')).status, 200);
  const reuse = await tokenRequest({ grant_type: 'refresh_token', refresh_token: first.refresh_token });
  assert.equal(reuse.json.error, 'invalid_grant');
  const afterReuse = await tokenRequest({ grant_type: 'refresh_token', refresh_token: second.json.refresh_token });
  assert.equal(afterReuse.json.error, 'invalid_grant', 'family revoked after reuse');
  const widen = await tokenRequest({ grant_type: 'refresh_token', refresh_token: 'x', scope: 'tpms.write' });
  assert.equal(widen.status, 400);
});

test('forged, tampered or wrong-audience tokens are rejected', async () => {
  const { privateKey } = await generateKeyPair('ES256');
  const forged = await new SignJWT({ scope: 'tpms.read', role: 'ADMIN' }).setProtectedHeader({ alg: 'ES256', typ: 'at+jwt' })
    .setIssuer(ISSUER).setAudience(PUBLIC_URL).setSubject(String((await Member.findOne({ username: 'demo.admin' }).lean())._id)).setIssuedAt().setExpirationTime('5m').sign(privateKey);
  assert.equal((await rpc(forged, 'tools/list')).status, 401);
  const { code, verifier } = await getCode();
  const good = (await tokenRequest({ grant_type: 'authorization_code', code, code_verifier: verifier, redirect_uri: REDIRECT, resource: PUBLIC_URL })).json.access_token;
  const [h, p, s] = good.split('.');
  const elevated = Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(p, 'base64url')), role: 'ADMIN' })).toString('base64url');
  assert.equal((await rpc(`${h}.${elevated}.${s}`, 'tools/list')).status, 401);
});

test('local development token stays local-only; anonymous access stays off', async () => {
  assert.equal((await rpc(TOKEN, 'tools/list')).status, 401, 'dev token through the tunnel');
  assert.equal((await rpc(TOKEN, 'tools/list', { Host: `127.0.0.1:${port}` })).status, 401, 'tunnel that rewrites Host to localhost still sends X-Forwarded-For');
  const local = await new Promise((resolve) => {
    const r = request({ host: '127.0.0.1', port, path: '/mcp', method: 'POST', headers: { Host: `127.0.0.1:${port}`, 'content-type': 'application/json', accept: 'application/json, text/event-stream', authorization: `Bearer ${TOKEN}` } }, (res) => { res.resume(); resolve(res.statusCode); });
    r.end(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }));
  });
  assert.equal(local, 200, 'Inspector on localhost keeps working with the dev token');
  assert.equal((await rpc(null, 'tools/call', { name: 'get_total_candidates', arguments: {} })).status, 401);
});
