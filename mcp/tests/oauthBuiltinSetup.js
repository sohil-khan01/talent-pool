import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import './setup.js';

export const PUBLIC_HOST = 'tunnel.test.example';
export const PUBLIC_URL = `https://${PUBLIC_HOST}/mcp`;
export const ISSUER = `https://${PUBLIC_HOST}`;
export const LOGIN_PASSWORD = `T-${randomBytes(12).toString('hex')}`;
process.env.MCP_OAUTH_MODE = 'builtin';
process.env.MCP_PUBLIC_URL = PUBLIC_URL;
process.env.MCP_ALLOWED_HOSTS = `localhost,127.0.0.1,${PUBLIC_HOST}`;
process.env.MCP_OAUTH_STATE_DIR = mkdtempSync(join(tmpdir(), 'tpms-oauth-test-'));
process.env.MCP_SYNTHETIC_LOGIN_PASSWORD = LOGIN_PASSWORD; // inherited by the seeder child process
