// Import this FIRST in every test file: it fixes the environment before src/config/env.js runs.
// Values set here win over mcp/.env (dotenv never overrides existing variables).
process.env.MCP_AUDIT_SILENT = 'true';
process.env.MCP_PORT = '0';
process.env.MCP_HOST = '127.0.0.1';
process.env.MCP_DEV_TOKEN = 'test-token-0123456789abcdef0123456789abcdef';
process.env.MCP_DEV_ROLE = 'MANAGER';
process.env.MCP_RATE_LIMIT_PER_MIN = '100000';
process.env.MCP_ALLOWED_HOSTS = 'localhost,127.0.0.1,tunnel.test.example';
process.env.MCP_ALLOWED_ORIGINS = '';
process.env.MCP_OAUTH_ISSUER = '';
process.env.MCP_OAUTH_AUDIENCE = '';
process.env.MCP_ALLOW_ANONYMOUS_SYNTHETIC = 'false';
// Never inherit the developer's tunnel / OAuth settings from mcp/.env
process.env.MCP_OAUTH_MODE = '';
process.env.MCP_PUBLIC_URL = '';
process.env.MCP_OAUTH_JWKS_URI = '';
process.env.MCP_OAUTH_STATE_DIR = '';
export const TOKEN = process.env.MCP_DEV_TOKEN;
