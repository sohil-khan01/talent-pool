import './setup.js';
export const JWKS_PORT = 18799;
process.env.MCP_OAUTH_ISSUER = 'https://issuer.test.example';
process.env.MCP_OAUTH_AUDIENCE = 'talentpool-mcp';
process.env.MCP_OAUTH_JWKS_URI = `http://127.0.0.1:${JWKS_PORT}/jwks.json`;
process.env.MCP_OAUTH_ROLE_CLAIM = 'tpms_role';
process.env.MCP_PUBLIC_URL = 'https://mcp.test.example/mcp';
process.env.MCP_ALLOWED_HOSTS = 'localhost,127.0.0.1,mcp.test.example';
