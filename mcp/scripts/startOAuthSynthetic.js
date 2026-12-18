// Try the full ChatGPT OAuth flow with FAKE data before using real records.
// Same port, tunnel URL and OAuth settings as `npm start` (from mcp/.env), but it serves the synthetic database
// and creates synthetic sign-in accounts with a fresh random password printed below.
//
//   npm run start:oauth-synthetic        (stop the normal `npm start` server first; Ctrl+C stops this one)
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';

process.env.MCP_USE_SYNTHETIC_DB = 'true';
process.env.MCP_OAUTH_MODE ||= 'builtin';
// Separate signing key and client registrations: synthetic tokens can never be used on the real-data server,
// and the ChatGPT client registered with the real server is left untouched.
process.env.MCP_OAUTH_STATE_DIR = fileURLToPath(new URL('../.oauth-synthetic', import.meta.url));
process.env.MCP_SYNTHETIC_LOGIN_PASSWORD = `Demo-${randomBytes(6).toString('hex')}`;

console.log('Seeding synthetic data and sign-in accounts...');
execFileSync(process.execPath, [fileURLToPath(new URL('./seedSynthetic.js', import.meta.url))], { stdio: 'inherit' });
console.log('\n==============================================================');
console.log(' SYNTHETIC OAuth test server (fake candidates, no real records)');
console.log(' Sign in on the TalentPool page with one of:');
console.log('   demo.recruiter  (RECRUITER)   demo.lead (TEAM_LEAD)   demo.admin (ADMIN)');
console.log(`   password: ${process.env.MCP_SYNTHETIC_LOGIN_PASSWORD}   (new on every start)`);
console.log('==============================================================\n');
await import('../src/server.js');
