// Real-browser check of the OAuth sign-in through ngrok (headless Microsoft Edge over CDP), against the
// SYNTHETIC OAuth server. Records the Origin header the browser really sends on POST /oauth/login.
// Prints no password, token or client secret.
import { spawn } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const BASE = 'https://outer-graceful-overhead.ngrok-free.dev';
const RESOURCE = `${BASE}/mcp`;
const REDIRECT = 'https://chatgpt.com/connector/oauth/tpms-browser-check';
const OUT = 'C:/Users/DELL/Desktop/talent-pool/mcp/zz-browser.txt';
const raw = readFileSync('C:/Users/DELL/Desktop/talent-pool/mcp/oauth-synthetic.log');
const logText = raw[0] === 0xff && raw[1] === 0xfe ? raw.toString('utf16le') : raw.toString('utf8'); // PowerShell *> writes UTF-16
const password = /password: (\S+)/.exec(logText)?.[1];
if (!password) throw new Error('synthetic password not found in oauth-synthetic.log');
const out = [];
const line = (k, v) => { out.push(`${k.padEnd(58)} ${v}`); writeFileSync(OUT, out.join('\n')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const UA = { 'user-agent': 'tpms-oauth-check/1.0' };

// 1. Dynamic client registration (what ChatGPT does first)
const reg = await (await fetch(`${BASE}/register`, { method: 'POST', headers: { ...UA, 'content-type': 'application/json' }, body: JSON.stringify({ client_name: 'Browser check', redirect_uris: [REDIRECT], token_endpoint_auth_method: 'client_secret_post', grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'] }) })).json();
line('DCR client registered', reg.client_id ? 'yes' : JSON.stringify(reg));
const verifier = randomBytes(32).toString('base64url');
const challenge = createHash('sha256').update(verifier).digest('base64url');
const authUrl = `${BASE}/authorize?${new URLSearchParams({ response_type: 'code', client_id: reg.client_id, redirect_uri: REDIRECT, code_challenge: challenge, code_challenge_method: 'S256', state: 'browser-state', scope: 'tpms.read', resource: RESOURCE })}`;

// 2. Headless Edge
const profile = mkdtempSync(join(tmpdir(), 'tpms-edge-'));
const edge = spawn('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', ['--headless=new', '--remote-debugging-port=9333', `--user-data-dir=${profile}`, '--no-first-run', '--disable-extensions', 'about:blank'], { stdio: 'ignore' });
let target;
for (let i = 0; i < 40 && !target; i++) { try { target = (await (await fetch('http://127.0.0.1:9333/json/list')).json()).find((t) => t.type === 'page'); } catch { /* starting */ } if (!target) await sleep(500); }
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r));
let id = 0; const pending = new Map(); const events = [];
ws.addEventListener('message', (m) => { const msg = JSON.parse(m.data); if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); } else events.push(msg); });
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const waitFor = async (pred, ms = 30000) => { const end = Date.now() + ms; while (Date.now() < end) { const e = events.find(pred); if (e) return e; await sleep(100); } return null; };

await send('Network.enable');
await send('Page.enable');
await send('Network.setExtraHTTPHeaders', { headers: { 'ngrok-skip-browser-warning': '1' } }); // skip ngrok's free-plan interstitial
await send('Fetch.enable', { patterns: [{ urlPattern: 'https://chatgpt.com/*', requestStage: 'Request' }] }); // never really call chatgpt.com

await send('Page.navigate', { url: authUrl });
await waitFor((e) => e.method === 'Page.loadEventFired');
const form = await send('Runtime.evaluate', { expression: '!!document.querySelector("form[action=\'/oauth/login\']")', returnByValue: true });
line('Browser opened /authorize, login form present', form.result?.result?.value);

const fill = (user, pass) => send('Runtime.evaluate', { expression: `(() => {
  const set = (el, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); };
  set(document.querySelector('input[name=username]'), ${JSON.stringify(user)});
  set(document.querySelector('input[name=password]'), ${JSON.stringify(pass)});
  const f = document.querySelector('form'); f.requestSubmit(f.querySelector('button[value=allow]'));
  return true; })()` });

// 3a. Wrong password: page must re-render with an error (and not 403)
events.length = 0;
await fill('demo.recruiter', 'definitely-wrong');
const wrongResp = await waitFor((e) => e.method === 'Network.responseReceived' && e.params.response.url.endsWith('/oauth/login'));
line('Browser POST /oauth/login wrong password', wrongResp?.params.response.status);
await waitFor((e) => e.method === 'Page.loadEventFired');

// 3b. Correct password
events.length = 0;
await fill('demo.recruiter', password);
const sent = await waitFor((e) => e.method === 'Network.requestWillBeSentExtraInfo' && events.some((x) => x.method === 'Network.requestWillBeSent' && x.params.requestId === e.params.requestId && x.params.request.url.endsWith('/oauth/login')));
const hdr = sent ? Object.fromEntries(Object.entries(sent.params.headers).map(([k, v]) => [k.toLowerCase(), v])) : {};
line('Origin header the browser actually sent', hdr.origin ?? '(none)');
line('Sec-Fetch-Site the browser sent', hdr['sec-fetch-site'] ?? '(none)');
const loginResp = await waitFor((e) => e.method === 'Network.responseReceived' && e.params.response.url.endsWith('/oauth/login'), 5000);
const redirectEv = await waitFor((e) => e.method === 'Network.requestWillBeSent' && e.params.redirectResponse && e.params.redirectResponse.url.endsWith('/oauth/login'));
line('Browser POST /oauth/login correct password', redirectEv ? redirectEv.params.redirectResponse.status : loginResp?.params.response.status);
const paused = await waitFor((e) => e.method === 'Fetch.requestPaused');
const cb = paused ? new URL(paused.params.request.url) : null;
if (paused) await send('Fetch.failRequest', { requestId: paused.params.requestId, errorReason: 'Aborted' });
line('Callback redirect to ChatGPT', cb ? `${cb.origin}${cb.pathname} state=${cb.searchParams.get('state')} iss=${cb.searchParams.get('iss')} code=${cb.searchParams.get('code') ? 'present' : 'missing'}` : 'none');
line('Referer sent to chatgpt.com', paused?.params.request.headers.Referer ?? paused?.params.request.headers.referer ?? '(none)');
ws.close(); edge.kill();
await sleep(1000);
try { rmSync(profile, { recursive: true, force: true }); } catch { /* edge still closing */ }

// 4. Token exchange with PKCE, then MCP calls
const form2 = (o) => new URLSearchParams(o);
const tokenRes = await fetch(`${BASE}/token`, { method: 'POST', headers: { ...UA, 'content-type': 'application/x-www-form-urlencoded' }, body: form2({ grant_type: 'authorization_code', code: cb.searchParams.get('code'), code_verifier: 'x'.repeat(43), redirect_uri: REDIRECT, resource: RESOURCE, client_id: reg.client_id, client_secret: reg.client_secret }) });
line('POST /token with WRONG code_verifier', `${tokenRes.status} ${(await tokenRes.json()).error}`);
const tok = await (await fetch(`${BASE}/token`, { method: 'POST', headers: { ...UA, 'content-type': 'application/x-www-form-urlencoded' }, body: form2({ grant_type: 'authorization_code', code: cb.searchParams.get('code'), code_verifier: verifier, redirect_uri: REDIRECT, resource: RESOURCE, client_id: reg.client_id, client_secret: reg.client_secret }) })).json();
line('POST /token with correct PKCE verifier', `${tok.access_token ? 200 : 'fail'} type=${tok.token_type} scope=${tok.scope} expires_in=${tok.expires_in}`);
const rpc = async (method, params = {}) => (await fetch(RESOURCE, { method: 'POST', headers: { ...UA, 'content-type': 'application/json', accept: 'application/json, text/event-stream', authorization: `Bearer ${tok.access_token}` }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) })).json();
line('tools/list', `${(await rpc('tools/list')).result?.tools?.length} tools`);
const count = (await rpc('tools/call', { name: 'get_candidate_count', arguments: {} })).result?.structuredContent;
line('tools/call get_candidate_count', count?.data?.count);
const list = (await rpc('tools/call', { name: 'get_candidates', arguments: { limit: 5 } })).result?.structuredContent;
line('tools/call get_candidates limit 5', `${list?.data?.candidates?.length} rows of ${list?.pagination?.total}: ${list?.data?.candidates?.map((c) => c.name).join(', ')}`);
line('  contact details in list rows', JSON.stringify(list).includes('@example.com') ? 'LEAKED' : 'not included');
