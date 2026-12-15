#!/usr/bin/env node
/**
 * TPMS MCP server.
 *
 *   node src/index.js            stdio: the AI client (Kiro, Claude Desktop ...) starts this process itself
 *   node src/index.js --http     Streamable HTTP on MCP_HOST:MCP_PORT/mcp, protected by MCP_AUTH_TOKEN
 *   node src/index.js --check    sign in to the website API once, print the result and exit
 *
 * stdout belongs to the MCP protocol in stdio mode, so every log line goes to stderr.
 */
import crypto from 'node:crypto';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import express from 'express';
import { loadConfig, ConfigError } from './config.js';
import { TpmsClient } from './client.js';
import { registerTools } from './tools.js';

const log = (...a) => console.error('[tpms-mcp]', ...a);

export const buildServer = (config, client) => {
  const server = new McpServer(
    { name: 'tpms', version: '1.0.0' },
    {
      instructions:
        `Talent Pool Management System (${config.envName}, ${config.apiUrl}). ` +
        'Use it to find and review candidates, read job descriptions, run AI matching, follow hiring pipelines and online tests. ' +
        (config.readOnly
          ? 'This connection is READ-ONLY: nothing can be changed or emailed.'
          : 'Tools that change data or send email are available: always confirm with the user before using them.'),
    },
  );
  const tools = registerTools(server, client, { readOnly: config.readOnly });
  return { server, tools };
};

const safeEqual = (a, b) => {
  const x = crypto.createHash('sha256').update(String(a)).digest();
  const y = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(x, y);
};

const runStdio = async (config, client) => {
  const { server, tools } = buildServer(config, client);
  await server.connect(new StdioServerTransport());
  log(`ready on stdio | env=${config.envName} | api=${config.apiUrl} | ${config.readOnly ? 'READ-ONLY' : 'read+write'} | ${tools.length} tools`);
};

const runHttp = async (config, client) => {
  const { host, port, authToken } = config.http;
  if (authToken.length < 24) throw new ConfigError('--http needs MCP_AUTH_TOKEN of at least 24 characters (anyone who has it can use the tools). Generate one with: node -e "console.log(require(\'crypto\').randomBytes(32).toString(\'hex\'))"');
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '1mb' }));

  app.get('/health', (_req, res) => res.json({ ok: true, env: config.envName, readOnly: config.readOnly }));

  app.use('/mcp', (req, res, next) => {
    const given = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
    if (!given || !safeEqual(given, authToken)) return res.status(401).json({ jsonrpc: '2.0', error: { code: -32001, message: 'Unauthorized' }, id: null });
    return next();
  });
  // Stateless: every request gets its own server and transport, so nothing is shared between callers
  app.post('/mcp', async (req, res) => {
    const { server } = buildServer(config, client);
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
    res.on('close', () => { transport.close(); server.close(); });
    try {
      await server.connect(transport);
      await transport.handleRequest(req, res, req.body);
    } catch (err) {
      log('request failed:', err.message);
      if (!res.headersSent) res.status(500).json({ jsonrpc: '2.0', error: { code: -32603, message: 'Internal server error' }, id: null });
    }
  });
  const notAllowed = (_req, res) => res.status(405).set('Allow', 'POST').json({ jsonrpc: '2.0', error: { code: -32000, message: 'Method not allowed.' }, id: null });
  app.get('/mcp', notAllowed);
  app.delete('/mcp', notAllowed);

  await new Promise((resolve, reject) => {
    const listener = app.listen(port, host, resolve);
    listener.on('error', reject);
  });
  log(`ready on http://${host}:${port}/mcp | env=${config.envName} | api=${config.apiUrl} | ${config.readOnly ? 'READ-ONLY' : 'read+write'}`);
  if (!['127.0.0.1', 'localhost', '::1'].includes(host)) log('listening beyond this computer: put it behind HTTPS (reverse proxy) before using it over the internet');
};

const main = async () => {
  const args = process.argv.slice(2);
  const config = loadConfig();
  const client = new TpmsClient(config);
  if (args.includes('--check')) {
    const who = await client.signIn();
    log(`OK: signed in to ${config.apiUrl} (URL from ${config.apiUrlSource}) as "${who.username}" (${who.role}) | env=${config.envName} | ${config.readOnly ? 'READ-ONLY' : 'read+write'}${config.envFile ? ` | settings from ${config.envFile}` : ''}`);
    return;
  }
  if (args.includes('--http')) await runHttp(config, client);
  else await runStdio(config, client);
};

main().catch((err) => {
  log(err instanceof ConfigError ? `Configuration problem: ${err.message}` : `Failed: ${err.message}`);
  process.exit(1);
});
