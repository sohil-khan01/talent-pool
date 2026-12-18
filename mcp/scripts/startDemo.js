// ChatGPT demo instance: no login, SYNTHETIC data only, separate port (8788 by default).
// The real-data instance (npm start, port 8787, token required) is not affected.
//
//   npm run start:demo                              -> http://127.0.0.1:8788/mcp
//   npm run start:demo -- abc123.ngrok-free.app     -> also accepts that tunnel hostname
//
// Fresh synthetic fixtures are seeded on every start (the seeder refuses any database except tpms_mcp_synthetic).
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const publicHost = (process.argv[2] || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
if (publicHost && !/^[a-z0-9.-]+$/.test(publicHost)) { console.error(`Invalid hostname: ${publicHost}`); process.exit(1); }

// Real environment variables win over mcp/.env (dotenv does not override), so set them before the config loads.
process.env.MCP_PORT = process.env.MCP_DEMO_PORT || '8788';
process.env.MCP_ALLOW_ANONYMOUS_SYNTHETIC = 'true';
process.env.MCP_ANONYMOUS_ROLE = process.env.MCP_ANONYMOUS_ROLE || 'RECRUITER';
process.env.MCP_ALLOWED_HOSTS = ['localhost', '127.0.0.1', publicHost].filter(Boolean).join(',');
process.env.MCP_PUBLIC_URL = publicHost ? `https://${publicHost}/mcp` : '';
process.env.MCP_OAUTH_ISSUER = '';
process.env.MCP_OAUTH_AUDIENCE = '';

console.log('Seeding synthetic demo data...');
execFileSync(process.execPath, [fileURLToPath(new URL('./seedSynthetic.js', import.meta.url))], { stdio: 'inherit' });
console.log(`DEMO MODE: no login, synthetic data only${publicHost ? `, public host ${publicHost}` : ''}`);
await import('../src/server.js');
