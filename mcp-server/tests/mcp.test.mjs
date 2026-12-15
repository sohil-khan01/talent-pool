// Run with: npm test   (uses a small fake website API, so no database or backend is needed)
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ID = 'a'.repeat(24);

// â”€â”€ fake website API â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
let fake; let fakeUrl; let validToken = 'T1'; let logins = 0; const seen = [];
before(async () => {
  fake = http.createServer((req, res) => {
    let raw = '';
    req.on('data', (c) => { raw += c; });
    req.on('end', () => {
      const body = raw ? JSON.parse(raw) : null;
      const url = new URL(req.url, 'http://x');
      const send = (status, data) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(data)); };
      if (req.method === 'POST' && url.pathname === '/api/auth/login') {
        if (body.password !== 'secret') return send(401, { message: 'Invalid username or password' });
        logins += 1; return send(200, { token: validToken, username: body.username, role: 'ADMIN' });
      }
      if (url.pathname === '/__expire') { validToken = 'T' + (logins + 1); return send(200, {}); }
      if (req.headers.authorization !== `Bearer ${validToken}`) return send(401, { message: 'Invalid or expired token' });
      seen.push(`${req.method} ${url.pathname}${url.search}`);
      if (url.pathname === '/api/candidate/all') return send(200, { page: { content: [{ id: ID, name: 'Asha', email: 'a@x.io', skills: ['Java', { name: 'SQL' }], totalExperience: '3 years' }], totalElements: 1 } });
      if (url.pathname === `/api/candidate/profile/${ID}`) return send(200, { id: ID, name: 'Asha' });
      if (url.pathname === '/api/jd/all') return send(200, [{ id: ID, title: 'Java Dev', skills: ['Java'], experience: '3+ years' }]);
      if (url.pathname === '/api/jd/optimize') return send(201, { id: ID, title: body.message.split('\n')[0], skills: ['Java'], experience: '' });
      if (url.pathname === '/api/ai/search') return send(200, { interpreted: { skills: ['Java'] }, parsedBy: 'rules', candidates: [{ candidateId: ID, name: 'Asha', score: 80, matchedSkills: ['Java'], missingSkills: [] }] });
      if (url.pathname === '/api/boom') return send(500, { message: 'database exploded' });
      return send(404, { message: `Route not found: ${req.method} ${url.pathname}` });
    });
  });
  await new Promise((r) => fake.listen(0, '127.0.0.1', r));
  fakeUrl = `http://127.0.0.1:${fake.address().port}`;
});
after(() => fake.close());

const baseEnv = () => ({ ...process.env, TPMS_ENV: 'test', TPMS_API_URL: `${fakeUrl}/api`, TPMS_USERNAME: 'admin', TPMS_PASSWORD: 'secret' });
const connect = async (extra = {}) => {
  const client = new Client({ name: 'test', version: '1' });
  await client.connect(new StdioClientTransport({ command: process.execPath, args: ['src/index.js'], cwd: root, env: { ...baseEnv(), ...extra }, stderr: 'ignore' }));
  return client;
};
const call = async (client, name, args = {}) => {
  const r = await client.callTool({ name, arguments: args });
  return { isError: !!r.isError, text: r.content[0].text, json: r.isError ? null : JSON.parse(r.content[0].text) };
};

test('read+write mode offers read and write tools; none of them deletes', async () => {
  const c = await connect({ TPMS_READ_ONLY: 'false' });
  const names = (await c.listTools()).tools.map((t) => t.name);
  for (const n of ['list_candidates', 'search_candidates_ai', 'create_job_description', 'schedule_online_test', 'send_email_to_candidates']) assert.ok(names.includes(n), n);
  assert.ok(!names.some((n) => /delete|remove/.test(n)));
  await c.close();
});

test('read-only mode hides every tool that changes data or sends email', async () => {
  const c = await connect({ TPMS_READ_ONLY: 'true' });
  const tools = (await c.listTools()).tools;
  const names = tools.map((t) => t.name);
  assert.ok(names.includes('list_candidates'));
  for (const n of ['create_job_description', 'add_candidate', 'move_candidate_stage', 'schedule_online_test', 'send_test_link', 'send_email_to_candidates', 'add_candidates_to_pipeline']) assert.ok(!names.includes(n), `${n} must be hidden`);
  assert.ok(tools.every((t) => t.annotations?.readOnlyHint === true));
  await c.close();
});

test('production defaults to read-only, local to read+write', async () => {
  const prod = await connect({ TPMS_ENV: 'production', TPMS_READ_ONLY: '' });
  assert.ok(!(await prod.listTools()).tools.some((t) => t.name === 'create_job_description'));
  await prod.close();
  const local = await connect({ TPMS_ENV: 'local', TPMS_READ_ONLY: '' });
  assert.ok((await local.listTools()).tools.some((t) => t.name === 'create_job_description'));
  await local.close();
});

test('tools return compact, readable data from the website API', async () => {
  const c = await connect();
  const list = await call(c, 'list_candidates', { search: 'asha', size: 5 });
  assert.equal(list.json.total, 1);
  assert.deepEqual(list.json.candidates[0].skills, ['Java', 'SQL']);          // both string and {name} skills
  assert.ok(seen.some((s) => s.startsWith('GET /api/candidate/all') && s.includes('search=asha') && s.includes('size=5')));
  const ai = await call(c, 'search_candidates_ai', { query: 'java developer' });
  assert.equal(ai.json.candidates[0].score, 80);
  const jds = await call(c, 'list_job_descriptions');
  assert.equal(jds.json[0].jobId, ID);
  const made = await call(c, 'create_job_description', { text: 'Java Developer\nNeeds Java and SQL, 3 years.' });
  assert.equal(made.json.title, 'Java Developer');
  await c.close();
});

test('bad input is rejected before it reaches the website', async () => {
  const c = await connect();
  const before = seen.length;
  const r = await c.callTool({ name: 'get_candidate', arguments: { candidateId: 'not-an-id' } }).catch((e) => ({ isError: true, content: [{ text: e.message }] }));
  assert.equal(r.isError, true);
  assert.equal(seen.length, before);
  const missing = await call(c, 'explain_candidate_match', { candidateId: ID });
  assert.equal(missing.isError, true);
  assert.match(missing.text, /jobId .* jobText/);
  await c.close();
});

test('an expired token is replaced by signing in again, once', async () => {
  const c = await connect();
  await call(c, 'list_job_descriptions');
  const before = logins;
  await fetch(`${fakeUrl}/__expire`);
  const again = await call(c, 'list_job_descriptions');
  assert.equal(again.isError, false);
  assert.equal(logins, before + 1);
  await c.close();
});

test('clear messages for a wrong password, an unreachable site and website errors', async () => {
  const wrong = await connect({ TPMS_PASSWORD: 'nope' });
  const r1 = await call(wrong, 'list_job_descriptions');
  assert.equal(r1.isError, true); assert.match(r1.text, /rejected TPMS_USERNAME/);
  await wrong.close();
  const down = await connect({ TPMS_API_URL: 'http://127.0.0.1:9/api', TPMS_TIMEOUT_MS: '3000' });
  const r2 = await call(down, 'list_job_descriptions');
  assert.equal(r2.isError, true); assert.match(r2.text, /Cannot reach the website API/);
  await down.close();
  const c = await connect();
  const r3 = await call(c, 'get_pipeline', { jobId: ID });
  assert.equal(r3.isError, true); assert.match(r3.text, /Route not found/);
  await c.close();
});

test('startup refuses to run without a login or (for http) without a long token', async () => {
  const run = (args, env) => new Promise((resolve) => {
    const p = spawn(process.execPath, ['src/index.js', ...args], { cwd: root, env: { ...baseEnv(), ...env }, stdio: ['ignore', 'pipe', 'pipe'] });
    let err = ''; p.stderr.on('data', (d) => { err += d; });
    p.on('exit', (code) => resolve({ code, err }));
  });
  const noLogin = await run(['--check'], { TPMS_USERNAME: '', TPMS_PASSWORD: '', TPMS_ENV: 'nologin' });
  assert.equal(noLogin.code, 1); assert.match(noLogin.err, /TPMS_USERNAME and TPMS_PASSWORD are required/);
  const weak = await run(['--http'], { MCP_AUTH_TOKEN: 'short', MCP_PORT: '0' });
  assert.equal(weak.code, 1); assert.match(weak.err, /MCP_AUTH_TOKEN of at least 24/);
  const ok = await run(['--check'], {});
  assert.equal(ok.code, 0); assert.match(ok.err, /OK: signed in/);
});

test('http mode: needs the bearer token, then works like stdio', async () => {
  const port = 38000 + Math.floor(Math.random() * 1000);
  const token = 'x'.repeat(40);
  const server = spawn(process.execPath, ['src/index.js', '--http'], { cwd: root, env: { ...baseEnv(), MCP_PORT: String(port), MCP_AUTH_TOKEN: token }, stdio: ['ignore', 'ignore', 'pipe'] });
  try {
    for (let i = 0; i < 40; i += 1) { try { await fetch(`http://127.0.0.1:${port}/health`); break; } catch { await new Promise((r) => setTimeout(r, 150)); } }
    const url = `http://127.0.0.1:${port}/mcp`;
    const init = { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }) };
    assert.equal((await fetch(url, init)).status, 401);
    assert.equal((await fetch(url, { ...init, headers: { ...init.headers, Authorization: 'Bearer wrong' } })).status, 401);
    assert.equal((await fetch(url, { method: 'GET', headers: { Authorization: `Bearer ${token}` } })).status, 405);
    const client = new Client({ name: 'http-test', version: '1' });
    await client.connect(new StreamableHTTPClientTransport(new URL(url), { requestInit: { headers: { Authorization: `Bearer ${token}` } } }));
    assert.ok((await client.listTools()).tools.length > 10);
    const r = await call(client, 'list_job_descriptions');
    assert.equal(r.json[0].title, 'Java Dev');
    await client.close();
  } finally { server.kill(); }
});

test('command line: tables, key=value arguments, read-only guard', async () => {
  const cli = (args, env = {}) => new Promise((resolve) => {
    const p = spawn(process.execPath, ['src/cli.js', ...args], { cwd: root, env: { ...baseEnv(), ...env }, stdio: ['ignore', 'pipe', 'pipe'] });
    let o = ''; let e = '';
    p.stdout.on('data', (d) => { o += d; }); p.stderr.on('data', (d) => { e += d; });
    p.on('exit', (code) => resolve({ code, o, e }));
  });
  const list = await cli(['candidates', 'asha']);
  assert.equal(list.code, 0); assert.match(list.o, /NAME\s+EMAIL/); assert.match(list.o, /Asha/);
  const found = await cli(['search', 'java developer']);
  assert.match(found.o, /SCORE\s+NAME/); assert.match(found.o, /Asha/);
  const raw = await cli(['jobs', '--json']);
  assert.equal(JSON.parse(raw.o)[0].jobId, ID);
  const pair = await cli(['call', 'list_candidates', 'search=asha', 'size=3']);
  assert.equal(JSON.parse(pair.o).candidates[0].name, 'Asha');
  const blocked = await cli(['call', 'add_candidate', 'name=x', 'email=x@x.io'], { TPMS_READ_ONLY: 'true' });
  assert.equal(blocked.code, 1); assert.match(blocked.e, /read-only/);
  const bad = await cli(['call', 'get_candidate', 'candidateId=abc']);
  assert.equal(bad.code, 1); assert.match(bad.e, /24-character id/);
});

test('the backend address can come from the website\'s own VITE_API_BASE_URL', async () => {
  const check = (env) => new Promise((resolve) => {
    const p = spawn(process.execPath, ['src/index.js', '--check'], { cwd: root, env: { ...baseEnv(), ...env }, stdio: ['ignore', 'ignore', 'pipe'] });
    let err = ''; p.stderr.on('data', (d) => { err += d; });
    p.on('exit', (code) => resolve({ code, err }));
  });
  const viaVite = await check({ TPMS_API_URL: '', VITE_API_BASE_URL: `${fakeUrl}/api/` });
  assert.equal(viaVite.code, 0); assert.match(viaVite.err, /URL from VITE_API_BASE_URL \(environment\)/);
  const explicit = await check({ TPMS_API_URL: `${fakeUrl}/api`, VITE_API_BASE_URL: 'http://wrong.invalid/api' });
  assert.equal(explicit.code, 0); assert.match(explicit.err, /URL from TPMS_API_URL/);
});
