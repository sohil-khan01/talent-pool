// Runs the real MCP server over HTTP against the SYNTHETIC database seeded by `npm run seed:synthetic`.
import { TOKEN } from './setup.js';
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { env, loadEnv } from '../src/config/env.js';
import { connectDatabase, disconnectDatabase } from '../src/config/database.js';
import { createApp } from '../src/app.js';
import { allTools } from '../src/tools/index.js';
import { makePrincipal } from '../src/middleware/permissions.js';
import { Candidate, models } from '../src/models.js';
import { SYNTHETIC_DB, syntheticUri } from '../src/config/syntheticDb.js';

let http; let base; let client; const ids = {};

const call = async (name, args = {}) => {
  const r = await client.callTool({ name, arguments: args });
  return { ...r, body: r.structuredContent };
};
const asRole = (role) => ({ authInfo: { extra: { principal: makePrincipal({ id: `t-${role}`, role }) } } });
const runAs = async (role, name, args = {}) => allTools.find((t) => t.name === name).run(args, asRole(role));

before(async () => {
  // Fresh synthetic fixtures every run (separate process: this one has writes locked).
  execFileSync(process.execPath, [fileURLToPath(new URL('../scripts/seedSynthetic.js', import.meta.url))], { stdio: 'pipe', timeout: 120000 });
  const db = await connectDatabase(syntheticUri());
  assert.equal(db, SYNTHETIC_DB, 'tests must run against the synthetic database');
  http = createApp().listen(0, '127.0.0.1');
  await new Promise((r) => http.once('listening', r));
  base = `http://127.0.0.1:${http.address().port}`;
  client = new Client({ name: 'test-client', version: '1.0.0' });
  await client.connect(new StreamableHTTPClientTransport(new URL(`${base}/mcp`), { requestInit: { headers: { Authorization: `Bearer ${TOKEN}` } } }));
  const c = await call('search_candidates', { q: 'Demo', limit: 100 });
  for (const x of c.body.data.candidates) ids[x.name] = x.candidateId;
  ids.jd = (await call('get_job_descriptions', { title: 'MERN' })).body.data.jobs[0].jobId;
  ids.test = (await call('get_completed_tests', {})).body.data.tests[0].testId;
  ids.result = (await call('get_test_attempts', {})).body.data.attempts[0].resultId;
});
after(async () => { await client?.close(); if (http) await new Promise((r) => http.close(r)); await disconnectDatabase(); });

test('initialize, server info and tool discovery', async () => {
  const info = client.getServerVersion();
  assert.equal(info.name, 'talentpool-ai-mcp'); assert.equal(info.version, '1.0.0');
  const { tools } = await client.listTools();
  assert.equal(tools.length, allTools.length);
  assert.ok(tools.every((t) => t.annotations.readOnlyHint === true && t.annotations.destructiveHint === false && t.outputSchema));
});

test('health endpoint reports database and read-only', async () => {
  const h = await (await fetch(`${base}/health`)).json();
  assert.equal(h.status, 'ok'); assert.equal(h.database, 'connected'); assert.equal(h.readOnly, true);
});

test('authentication: missing and wrong tokens are rejected; no stack or secrets in the reply', async () => {
  for (const headers of [{}, { Authorization: 'Bearer wrong' }, { Authorization: 'Basic abc' }]) {
    const r = await fetch(`${base}/mcp`, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', ...headers }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }) });
    assert.equal(r.status, 401);
    assert.ok(!(await r.text()).includes(TOKEN));
  }
});

test('host and origin validation', async () => {
  const mk = (headers) => fetch(`${base}/health`, { headers }); // fetch cannot override Host, so use node:http for that
  assert.equal((await mk({ Origin: 'https://evil.example' })).status, 403);
  const { request } = await import('node:http');
  const status = await new Promise((res) => { const r = request({ host: '127.0.0.1', port: http.address().port, path: '/health', headers: { Host: 'evil.example' } }, (x) => res(x.statusCode)); r.end(); });
  assert.equal(status, 403);
});

test('GET /mcp is not allowed (stateless)', async () => {
  assert.equal((await fetch(`${base}/mcp`, { headers: { Authorization: `Bearer ${TOKEN}` } })).status, 405);
});

test('dashboard summary comes from the database', async () => {
  const r = await call('get_dashboard_summary');
  assert.equal(r.body.success, true);
  assert.equal(r.body.data.candidates.total, 10);
  assert.equal(r.body.data.openPositions, 3);
  assert.equal(r.body.data.pipeline.stages.length, 6);
  const total = await call('get_total_candidates');
  assert.equal(total.body.data.total, 10);
  assert.equal((await call('get_open_positions')).body.data.count, 3);
});

test('candidate search by skills, experience, pagination', async () => {
  const both = await call('get_candidates_by_skill', { skills: ['React.js', 'Node.js'] });
  assert.deepEqual(both.body.data.candidates.map((c) => c.name).sort(), ['Demo Asha Rao', 'Demo Rahul Mehta']);
  const java = await call('get_candidates_by_experience', { minExperience: 2, skill: 'Java' });
  assert.deepEqual(java.body.data.candidates.map((c) => c.name).sort(), ['Demo Priya Nair', 'Demo Vikram Shah']);
  const p1 = await call('get_candidates', { limit: 3, page: 1 });
  const p4 = await call('get_candidates', { limit: 3, page: 4 });
  assert.equal(p1.body.data.candidates.length, 3); assert.equal(p1.body.pagination.total, 10); assert.equal(p1.body.pagination.hasMore, true);
  assert.equal(p4.body.data.candidates.length, 1);
  assert.equal((await call('get_candidates', {})).body.pagination.limit, 20);
  const none = await call('search_candidates', { q: 'no-such-person-xyz' });
  assert.equal(none.body.success, true); assert.deepEqual(none.body.data.candidates, []);
  assert.equal((await call('get_recent_candidates', { days: 7 })).body.pagination.total, 7);
});

test('invalid input: bad ObjectId, limit over max, unknown keys, operator objects', async () => {
  for (const [name, args] of [
    ['get_candidate_details', { candidateId: '123' }], ['get_candidate_details', { candidateId: { $ne: null } }],
    ['get_candidates', { limit: 101 }], ['get_candidates', { page: 0 }], ['get_candidates', { filter: { $where: '1' } }],
    ['search_candidates', { q: { $regex: '.*' } }], ['search_candidates', { skills: [{ $ne: 1 }] }], ['get_candidates', { fromDate: '2025-13-40' }],
  ]) {
    const r = await client.callTool({ name, arguments: args }).catch((e) => ({ isError: true, thrown: e.message }));
    assert.equal(r.isError, true, `${name} ${JSON.stringify(args)}`);
  }
});

test('NoSQL / regex injection strings are treated as literal text', async () => {
  for (const q of ['.*', '^', '(?i)', '{"$ne":null}', "'; db.dropDatabase(); //"]) {
    const r = await call('search_candidates', { q });
    assert.equal(r.body.success, true, q);
    assert.equal(r.body.data.candidates.length, 0, `${q} must not match everything`);
  }
  assert.equal((await call('get_candidate_count', {})).body.data.count, 10);
});

test('unknown candidate gives a clean not-found, not an internal error', async () => {
  const r = await call('get_candidate_details', { candidateId: '64b7f0f2a1b2c3d4e5f60718' });
  assert.equal(r.isError, true); assert.equal(r.body.error.code, 'NOT_FOUND');
});

test('candidate details: contact masked, no file paths, injection flagged', async () => {
  const r = await call('get_candidate_details', { candidateId: ids['Demo Asha Rao'] });
  const s = JSON.stringify(r.body);
  assert.equal(r.body.data.contact.masked, true);
  assert.ok(!s.includes('demo.candidate1@example.com') && !s.includes('555010'));
  assert.ok(!/resumePath|uploads\/|secret-name|profileImage/i.test(s));
  const bad = await call('get_resume_summary', { candidateId: ids['Demo Zed Injection'] });
  assert.ok(bad.body.meta.untrustedContent);
  assert.equal(bad.body.meta.possibleInstructionsDetected, 1);
  assert.equal(bad.body.data.counts.technicalSkills, 2);
});

test('resume tools: parsing status and statistics', async () => {
  const st = await call('get_resume_upload_statistics');
  assert.equal(st.body.data.candidatesWithResume, 9);
  const failed = await call('get_resume_parsing_status', {});
  assert.equal(failed.body.data.failed.length, 0); // the one candidate without a resume is not a "failed" resume
  assert.equal((await call('get_resume_parsing_status', { candidateId: ids['Demo Tara Das'] })).body.data.parsingStatus, 'NO_RESUME_UPLOADED');
  assert.equal((await call('get_customized_resume_details', {})).body.error.code, 'NOT_SUPPORTED');
  assert.deepEqual((await call('get_resume_skills', { candidateId: ids['Demo Vikram Shah'] })).body.data.skills.technical, ['Java', 'Spring Boot', 'MySQL', 'REST APIs']);
});

test('JD matching returns the app score with methodology and never invents data', async () => {
  const r = await call('get_jd_match_results', { jobId: ids.jd });
  assert.equal(r.body.success, true);
  assert.equal(r.body.data.matches[0].name, 'Demo Asha Rao');
  assert.ok(r.body.meta.notes.some((n) => /Methodology/.test(n)) && r.body.meta.notes.some((n) => /Limitations/.test(n)));
  const gap = await call('get_candidate_skill_gaps', { candidateId: ids['Demo Karan Verma'], jobId: ids.jd });
  assert.deepEqual(gap.body.data.missingSkills.sort(), ['Express.js', 'MongoDB', 'React.js']);
  const cmp = await call('get_candidate_skill_comparison', { candidateId: ids['Demo Asha Rao'], jobTitle: 'MERN Stack' });
  assert.deepEqual(cmp.body.data.missingSkills, []);
});

test('online tests: results, statistics and exam security', async () => {
  const completed = await call('get_completed_tests', {});
  assert.equal(completed.body.pagination.total, 4);
  assert.equal((await call('get_pending_tests', {})).body.pagination.total, 2);
  assert.equal((await call('get_active_tests', {})).body.pagination.total, 1);
  const java = await call('get_average_test_score', { title: 'Java' });
  assert.equal(java.body.data.averagePercentage, 60); // 80 and 40
  const rate = await call('get_test_completion_rate', {});
  assert.equal(rate.body.data.completed, 4);
  const res = await call('get_candidate_test_results', { candidateId: ids['Demo Asha Rao'] });
  assert.equal(res.body.data.results.length, 2);
  const one = await call('get_test_result_summary', { resultId: ids.result });
  for (const k of ['totalQuestions', 'attemptedQuestions', 'correctAnswers', 'incorrectAnswers', 'unansweredQuestions', 'totalMarks', 'obtainedMarks', 'percentage', 'durationSeconds', 'submittedAt', 'evaluationStatus']) assert.ok(k in one.body.data, k);
  assert.equal((await call('get_test_performance_report', {})).body.success, true);
  assert.equal((await call('get_question_wise_statistics', {})).body.success, true);
});

test('hiring pipeline uses stages from the schema', async () => {
  const st = await call('get_pipeline_stages');
  assert.deepEqual(st.body.data.stages.map((s) => s.stage), ['applied', 'screening', 'online_test', 'interview', 'selected', 'rejected']);
  assert.equal(st.body.data.stages.reduce((n, s) => n + s.count, 0), 8);
  assert.equal((await call('get_candidates_by_stage', { stage: 'interview' })).body.pagination.total, 1);
  assert.equal((await client.callTool({ name: 'get_candidates_by_stage', arguments: { stage: 'hired' } }).catch(() => ({ isError: true }))).isError, true);
  assert.equal((await call('get_pipeline_conversion_report', {})).body.success, true);
});

test('talent radar, team, messaging and reports respond', async () => {
  assert.equal((await call('search_talent_pool', { anySkills: ['AWS', 'Docker'] })).body.pagination.total, 1);
  assert.ok((await call('get_skill_distribution', {})).body.data.skills.length > 0);
  assert.equal((await call('get_candidates_by_technology', { technology: 'Elasticsearch' })).body.pagination.total, 1);
  assert.equal((await call('get_experience_distribution')).body.data.total, 10);
  const members = await call('get_team_members', {});
  assert.equal(members.body.pagination.total, 5); // deleted members excluded
  assert.equal((await call('get_active_members', {})).body.pagination.total, 4);
  assert.ok(!JSON.stringify(members.body).includes('password'));
  assert.equal((await call('get_messaging_summary')).body.success, true);
  assert.equal((await call('get_monthly_recruitment_report', {})).body.data.period, 'month');
  assert.equal((await call('get_daily_recruitment_report', { date: '2020-01-01' })).body.data.candidates.added, 0);
});

test('sensitive data sweep: no tool leaks emails, phones, paths, answer keys or secrets', async () => {
  const args = {
    get_candidate_details: { candidateId: ids['Demo Asha Rao'] }, get_resume_details: { candidateId: ids['Demo Asha Rao'] },
    get_job_description_details: { jobId: ids.jd }, get_test_details: { testId: ids.test }, get_test_result_summary: { resultId: ids.result },
    get_candidate_test_results: { candidateId: ids['Demo Asha Rao'] }, get_candidate_hiring_status: { candidateId: ids['Demo Asha Rao'] },
    get_candidate_communication_status: { candidateId: ids['Demo Asha Rao'] }, get_candidate_message_history: { candidateId: ids['Demo Asha Rao'] },
    get_candidate_skill_comparison: { candidateId: ids['Demo Asha Rao'], jobId: ids.jd }, get_candidate_skill_gaps: { candidateId: ids['Demo Asha Rao'], jobId: ids.jd },
    get_jd_match_results: { jobId: ids.jd }, get_candidates_by_stage: { stage: 'applied' }, get_candidates_by_skill: { skills: ['Java'] }, get_candidates_by_experience: { minExperience: 0 },
    get_candidates_by_education: { education: 'MCA' }, get_candidates_by_job_role: { jobRole: 'developer' }, get_candidates_by_status: { status: 'ACTIVE' },
    get_candidates_by_technology: { technology: 'React' }, get_test_participants: { title: 'Java' }, get_member_details: { memberId: (await call('get_team_members', {})).body.data.members[0].memberId },
  };
  const forbidden = [/@example\.com/i, /555010/, /secret-/i, /SECRET/, /resumePath|profileImagePath|uploads\//, /\$2[aby]\$/, /password/i, new RegExp(TOKEN), /mongodb(\+srv)?:\/\//];
  for (const t of allTools) {
    const r = await client.callTool({ name: t.name, arguments: args[t.name] || {} });
    const s = JSON.stringify(r);
    for (const re of forbidden) assert.ok(!re.test(s), `${t.name} leaked ${re}`);
  }
});

test('authorization is enforced inside every tool', async () => {
  for (const t of allTools) {
    const none = await runAs('NONE', t.name, {});
    assert.equal(none.isError, true, t.name);
    assert.equal(none.structuredContent.error.code, 'FORBIDDEN', t.name);
  }
  const unauth = await allTools[0].run({}, {});
  assert.equal(unauth.structuredContent.error.code, 'UNAUTHENTICATED');
  assert.equal((await runAs('RECRUITER', 'get_daily_recruitment_report')).structuredContent.error.code, 'FORBIDDEN');
  assert.equal((await runAs('RECRUITER', 'get_team_members')).structuredContent.error.code, 'FORBIDDEN');
  assert.equal((await runAs('SENIOR_RECRUITER', 'get_candidate_message_history', { candidateId: ids['Demo Asha Rao'] })).structuredContent.error.code, 'FORBIDDEN', 'message history needs explicit permission');
  assert.equal((await runAs('RECRUITER', 'get_candidate_details', { candidateId: ids['Demo Asha Rao'], includeContact: true })).structuredContent.error.code, 'FORBIDDEN');
  const admin = await runAs('ADMIN', 'get_candidate_details', { candidateId: ids['Demo Asha Rao'], includeContact: true });
  assert.equal(admin.structuredContent.data.contact.email, 'demo.candidate1@example.com');
});

test('anonymous mode: off by default; when on, works only on the synthetic database and never with a bad token', async () => {
  const { anonymousAllowed } = await import('../src/middleware/auth.js');
  assert.equal(anonymousAllowed(), false);
  env.MCP_ALLOW_ANONYMOUS_SYNTHETIC = true;
  try {
    assert.equal(anonymousAllowed(), true); // connected to tpms_mcp_synthetic
    const post = (headers) => fetch(`${base}/mcp`, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', ...headers }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'get_total_candidates', arguments: {} } }) });
    const ok = await (await post({})).json();
    assert.equal(ok.result.structuredContent.data.total, 10);
    assert.equal((await post({ Authorization: 'Bearer wrong' })).status, 401, 'a wrong token is still rejected');
    const pii = await runAs('RECRUITER', 'get_candidate_details', { candidateId: ids['Demo Asha Rao'], includeContact: true });
    assert.equal(pii.structuredContent.error.code, 'FORBIDDEN', 'anonymous role cannot unmask contacts');
  } finally { env.MCP_ALLOW_ANONYMOUS_SYNTHETIC = false; }
});

test('host validation (MCP SDK): exact hostnames, any port, everything else 403', async () => {
  const { request } = await import('node:http');
  const port = http.address().port;
  const get = (host, path = '/health', headers = {}) => new Promise((res) => {
    const r = request({ host: '127.0.0.1', port, path, headers: { Host: host, ...headers } }, (x) => { x.resume(); res(x.statusCode); });
    r.end();
  });
  assert.equal(await get(`localhost:${port}`), 200);
  assert.equal(await get(`127.0.0.1:${port}`), 200);
  assert.equal(await get('tunnel.test.example'), 200);           // listed public tunnel host
  assert.equal(await get('tunnel.test.example:443'), 200);       // SDK ignores the port
  for (const bad of ['evil.example', 'localhost.evil.example', 'evil-tunnel.test.example', 'test.example', 'tunnel.test.example.evil.example']) {
    assert.equal(await get(bad), 403, bad);
  }
});

test('dev token works only for direct local requests, never through a tunnel or proxy', async () => {
  const { request } = await import('node:http');
  const port = http.address().port;
  const post = (headers) => new Promise((res) => {
    const body = JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' });
    const r = request({ host: '127.0.0.1', port, path: '/mcp', method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', authorization: `Bearer ${TOKEN}`, ...headers } }, (x) => { x.resume(); res(x.statusCode); });
    r.end(body);
  });
  assert.equal(await post({ Host: `127.0.0.1:${port}` }), 200, 'direct local call');
  assert.equal(await post({ Host: 'tunnel.test.example' }), 401, 'public tunnel host');
  assert.equal(await post({ Host: `localhost:${port}`, 'X-Forwarded-For': '203.0.113.9' }), 401, 'tunnel that rewrites Host to localhost (ngrok --host-header=rewrite)');
  assert.equal(await post({ Host: `localhost:${port}`, 'X-Forwarded-Host': 'tunnel.test.example' }), 401);
  assert.equal(await post({ Host: `localhost:${port}`, 'CF-Connecting-IP': '203.0.113.9' }), 401, 'cloudflared');
  assert.equal(await post({ Host: `localhost:${port}`, Forwarded: 'for=203.0.113.9' }), 401);
});

test('config refuses wildcard or malformed allowed hosts', () => {
  for (const bad of ['*', '*.ngrok-free.dev', 'localhost:*', 'localhost:8787', 'https://abc.ngrok-free.dev', 'abc.ngrok-free.dev/mcp']) {
    assert.throws(() => loadEnv({ MCP_DEV_TOKEN: 'a'.repeat(40), MCP_ALLOWED_HOSTS: `localhost,${bad}` }), /MCP_ALLOWED_HOSTS/, bad);
  }
  assert.throws(() => loadEnv({ MCP_DEV_TOKEN: 'a'.repeat(40), MCP_PUBLIC_URL: 'https://other.example/mcp' }), /must also be listed/);
  for (const bad of ['*', 'null', 'https://*.ngrok-free.dev', 'https://abc.ngrok-free.dev/', 'https://abc.ngrok-free.dev/mcp', 'abc.ngrok-free.dev']) {
    assert.throws(() => loadEnv({ MCP_DEV_TOKEN: 'a'.repeat(40), MCP_ALLOWED_ORIGINS: bad }), /MCP_ALLOWED_ORIGINS/, bad);
  }
  assert.deepEqual(loadEnv({ MCP_DEV_TOKEN: 'a'.repeat(40), MCP_ALLOWED_ORIGINS: 'https://outer-graceful-overhead.ngrok-free.dev,http://localhost:6274' }).allowedOrigins, ['https://outer-graceful-overhead.ngrok-free.dev', 'http://localhost:6274']);
  const ok = loadEnv({ MCP_DEV_TOKEN: 'a'.repeat(40), MCP_ALLOWED_HOSTS: 'localhost,127.0.0.1,outer-graceful-overhead.ngrok-free.dev', MCP_PUBLIC_URL: 'https://outer-graceful-overhead.ngrok-free.dev/mcp' });
  assert.deepEqual(ok.allowedHosts, ['localhost', '127.0.0.1', 'outer-graceful-overhead.ngrok-free.dev']);
});

test('read-only: tools cannot change data and the database is unchanged', async () => {
  const before = await Candidate.countDocuments();
  assert.throws(() => Candidate.updateOne({}, { $set: { name: 'x' } }), /read-only/);
  assert.throws(() => models.TestResult.deleteMany({}), /read-only/);
  assert.equal(await Candidate.countDocuments(), before);
  const { tools } = await client.listTools();
  assert.ok(!tools.some((t) => /^(create|update|delete|send|submit|move|reject|hire)/.test(t.name)));
});
