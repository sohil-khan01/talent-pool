// One command for the ChatGPT demo: opens a Cloudflare Quick Tunnel to the DEMO instance (port 8788,
// synthetic data, no login) and starts that instance with the tunnel hostname allowed.
// The real-data server (port 8787) is never exposed.
//
//   npm run chatgpt:demo        (Ctrl+C stops both)
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const PORT = process.env.MCP_DEMO_PORT || '8788';
const local = join(process.env.USERPROFILE || process.env.HOME || '', '.local', 'bin', process.platform === 'win32' ? 'cloudflared.exe' : 'cloudflared');
const bin = process.env.CLOUDFLARED_PATH || (existsSync(local) ? local : 'cloudflared');

const children = [];
const stopAll = () => { for (const c of children) if (!c.killed) c.kill(); };
process.on('SIGINT', () => { stopAll(); process.exit(0); });
process.on('SIGTERM', () => { stopAll(); process.exit(0); });

console.log(`Opening Cloudflare Quick Tunnel to http://127.0.0.1:${PORT} ...`);
// --no-autoupdate: never replace the binary while running
const tunnel = spawn(bin, ['tunnel', '--no-autoupdate', '--url', `http://127.0.0.1:${PORT}`], { stdio: ['ignore', 'pipe', 'pipe'] });
children.push(tunnel);
tunnel.on('error', (err) => { console.error(`Could not start cloudflared (${err.code}). Install it or set CLOUDFLARED_PATH.`); process.exit(1); });
tunnel.on('exit', (code) => { console.error(`cloudflared exited (${code}).`); stopAll(); process.exit(1); });

let started = false;
const timer = setTimeout(() => { if (!started) { console.error('No tunnel URL after 60 s. Check the internet connection.'); stopAll(); process.exit(1); } }, 60_000);

const onOutput = (buf) => {
  const text = buf.toString();
  if (process.env.CLOUDFLARED_VERBOSE) process.stderr.write(text);
  const m = text.match(/https:\/\/([a-z0-9-]+\.trycloudflare\.com)/);
  if (!m || started) return;
  started = true;
  clearTimeout(timer);
  const host = m[1];
  const demo = spawn(process.execPath, [fileURLToPath(new URL('./startDemo.js', import.meta.url)), host], { stdio: 'inherit', env: { ...process.env, MCP_DEMO_PORT: PORT } });
  children.push(demo);
  demo.on('exit', (code) => { stopAll(); process.exit(code ?? 0); });
  setTimeout(() => {
    console.log('\n==============================================================');
    console.log(' ChatGPT MCP server URL (synthetic demo data, no login):');
    console.log(`   https://${host}/mcp`);
    console.log(' ChatGPT -> Plugins -> + -> Add custom MCP server');
    console.log('   Authentication: No authentication');
    console.log(' This URL changes every time this command starts.');
    console.log(' Ctrl+C stops the tunnel and the demo server.');
    console.log('==============================================================\n');
  }, 6000);
};
tunnel.stdout.on('data', onOutput);
tunnel.stderr.on('data', onOutput);
