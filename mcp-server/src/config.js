/**
 * Settings come from environment variables, with an optional file `mcp-server/.env.<TPMS_ENV>` filling in
 * whatever the environment does not set (a variable that is already set always wins).
 *
 *   TPMS_ENV         local (default) | production          which .env.<name> file to read
 *   TPMS_API_URL     backend API, e.g. http://localhost:2000/api or https://tpms.8bit.co.in/api
 *                    Leave it out to reuse the website's own VITE_API_BASE_URL: from the environment, or from
 *                    ../frontend/.env (local) / ../frontend/.env.production (production).
 *   TPMS_USERNAME    website login used by the MCP server
 *   TPMS_PASSWORD
 *   TPMS_READ_ONLY   true | false      true hides every tool that changes data or sends email.
 *                                      Default: false for local, TRUE for production.
 *   MCP_HOST / MCP_PORT / MCP_AUTH_TOKEN    only for `--http` mode (see README)
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// The website's own setting (VITE_API_BASE_URL) lives in these files, so the same URL can be reused
const FRONTEND_ENV_FILE = { local: '.env', production: '.env.production' };
const DEFAULT_API = { local: 'http://localhost:2000/api', production: 'https://tpms.8bit.co.in/api' };
const bool = (v, fallback) => (v === undefined || v === '' ? fallback : /^(1|true|yes|on)$/i.test(String(v)));

export class ConfigError extends Error {}

export const loadConfig = (env = process.env) => {
  const name = String(env.TPMS_ENV || 'local').toLowerCase();
  if (!/^[a-z0-9_-]+$/.test(name)) throw new ConfigError(`TPMS_ENV "${name}" is not a valid name`);
  const file = path.join(root, `.env.${name}`);
  const fromFile = fs.existsSync(file) ? dotenv.parse(fs.readFileSync(file)) : {};
  const get = (key) => (env[key] !== undefined && env[key] !== '' ? env[key] : fromFile[key]);

  let frontendValue;
  if (FRONTEND_ENV_FILE[name]) {
    const frontendFile = path.join(root, '..', 'frontend', FRONTEND_ENV_FILE[name]);
    if (fs.existsSync(frontendFile)) frontendValue = dotenv.parse(fs.readFileSync(frontendFile)).VITE_API_BASE_URL;
  }
  const sources = [
    ['TPMS_API_URL', get('TPMS_API_URL')],
    ['VITE_API_BASE_URL (environment)', get('VITE_API_BASE_URL')],
    [`frontend/${FRONTEND_ENV_FILE[name]} (VITE_API_BASE_URL)`, frontendValue],
    ['built-in default', DEFAULT_API[name]],
  ];
  const [apiUrlSource, rawUrl] = sources.find(([, v]) => v) || ['', ''];
  const apiUrl = String(rawUrl || '').replace(/\/+$/, '');
  if (!/^https?:\/\//.test(apiUrl)) throw new ConfigError(`TPMS_API_URL is not set for the "${name}" environment (expected something like http://localhost:2000/api)`);
  const username = get('TPMS_USERNAME');
  const password = get('TPMS_PASSWORD');
  if (!username || !password) {
    throw new ConfigError(`TPMS_USERNAME and TPMS_PASSWORD are required. Put them in mcp-server/.env.${name} (copy .env.example) or in the MCP client's "env" block.`);
  }
  const production = name === 'production';
  return {
    envName: name,
    apiUrl,
    apiUrlSource,
    username,
    password,
    readOnly: bool(get('TPMS_READ_ONLY'), production),
    timeoutMs: Number(get('TPMS_TIMEOUT_MS')) || 30_000,
    http: {
      host: get('MCP_HOST') || '127.0.0.1',
      port: Number(get('MCP_PORT')) || 3333,
      authToken: get('MCP_AUTH_TOKEN') || '',
    },
    envFile: fs.existsSync(file) ? file : null,
  };
};
