import { JWKS_PORT } from './oauthSetup.js';
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { SignJWT, exportJWK, generateKeyPair } from 'jose';
import { verifyBearer } from '../src/middleware/auth.js';
import { createApp } from '../src/app.js';

let jwks; let priv; let other;
before(async () => {
  const kp = await generateKeyPair('RS256');
  priv = kp.privateKey;
  other = (await generateKeyPair('RS256')).privateKey;
  const jwk = { ...(await exportJWK(kp.publicKey)), kid: 'k1', alg: 'RS256', use: 'sig' };
  jwks = createServer((_q, s) => { s.setHeader('content-type', 'application/json'); s.end(JSON.stringify({ keys: [jwk] })); }).listen(JWKS_PORT, '127.0.0.1');
  await new Promise((r) => jwks.once('listening', r));
});
after(() => new Promise((r) => jwks.close(r)));

const sign = (claims, { key = priv, aud = 'talentpool-mcp', iss = 'https://issuer.test.example', exp = '5m' } = {}) =>
  new SignJWT(claims).setProtectedHeader({ alg: 'RS256', kid: 'k1' }).setSubject('user-1').setIssuer(iss).setAudience(aud).setIssuedAt().setExpirationTime(exp).sign(key);

test('OAuth: valid token maps the role claim to permissions', async () => {
  const p = await verifyBearer(await sign({ tpms_role: 'RECRUITER' }));
  assert.equal(p.source, 'oauth'); assert.equal(p.role, 'RECRUITER');
  assert.ok(p.permissions.has('candidates:read')); assert.ok(!p.permissions.has('pii:read'));
});

test('OAuth: wrong audience, issuer, signature or expired token is rejected', async () => {
  assert.equal(await verifyBearer(await sign({ tpms_role: 'ADMIN' }, { aud: 'other' })), null);
  assert.equal(await verifyBearer(await sign({ tpms_role: 'ADMIN' }, { iss: 'https://evil.example' })), null);
  assert.equal(await verifyBearer(await sign({ tpms_role: 'ADMIN' }, { key: other })), null);
  assert.equal(await verifyBearer(await sign({ tpms_role: 'ADMIN' }, { exp: Math.floor(Date.now() / 1000) - 60 })), null);
});

test('OAuth: missing or unknown role grants no permissions (never admin)', async () => {
  for (const claims of [{}, { tpms_role: 'SUPERUSER' }, { tpms_role: ['ADMIN'] }]) {
    const p = await verifyBearer(await sign(claims));
    assert.equal(p.permissions.size, 0, JSON.stringify(claims));
  }
});

test('OAuth: 401 advertises protected-resource metadata', async () => {
  const http = createApp().listen(0, '127.0.0.1');
  await new Promise((r) => http.once('listening', r));
  const url = `http://127.0.0.1:${http.address().port}`;
  try {
    const r = await fetch(`${url}/mcp`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
    assert.equal(r.status, 401);
    assert.match(r.headers.get('www-authenticate'), /resource_metadata="https:\/\/mcp\.test\.example\/\.well-known\/oauth-protected-resource\/mcp"/);
    const meta = await (await fetch(`${url}/.well-known/oauth-protected-resource`)).json();
    assert.equal(meta.resource, 'https://mcp.test.example/mcp');
    assert.deepEqual(meta.authorization_servers, ['https://issuer.test.example']);
  } finally { await new Promise((r) => http.close(r)); }
});
