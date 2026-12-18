import express from 'express';
import helmet from 'helmet';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { env } from './config/env.js';
import { createMcpServer, toolCount } from './createMcpServer.js';
import { validateHost, validateOrigin } from './middleware/hostOrigin.js';
import { authenticate } from './middleware/auth.js';
import { authorizationServerRouter, discoveryRouter } from './oauth/routes.js';
import { authFailureLimiter, preAuthLimiter, requestLimiter } from './middleware/rateLimiter.js';
import { isDatabaseUp } from './config/database.js';
import { logError } from './utils/audit.js';

const rpcError = (res, status, code, message) => res.status(status).json({ jsonrpc: '2.0', error: { code, message }, id: null });

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use(helmet());
  app.use(validateHost()); // MCP SDK DNS-rebinding protection (exact hostnames from MCP_ALLOWED_HOSTS)
  app.use(validateOrigin);
  app.use(preAuthLimiter);

  app.get('/health', (_req, res) => {
    const db = isDatabaseUp();
    res.status(db ? 200 : 503).json({ status: db ? 'ok' : 'degraded', name: env.MCP_SERVER_NAME, version: env.version, database: db ? 'connected' : 'disconnected', tools: toolCount, readOnly: true });
  });
  // OAuth discovery (RFC 9728 protected resource + RFC 8414 authorization server) and, in builtin mode,
  // the authorization server endpoints from the MCP SDK (/authorize, /token, /register, /revoke) plus /oauth/login.
  app.use(discoveryRouter());
  app.use(authorizationServerRouter());

  app.post('/mcp', authFailureLimiter, authenticate, requestLimiter, express.json({ limit: '100kb' }), async (req, res) => {
    const server = createMcpServer();
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
    res.on('close', () => { transport.close(); server.close(); });
    try {
      await server.connect(transport);
      await transport.handleRequest(req, res, req.body);
    } catch (err) {
      logError('mcp request failed', err);
      if (!res.headersSent) rpcError(res, 500, -32603, 'Internal server error');
    }
  });

  // Stateless server: no SSE stream and no sessions to delete.
  app.all('/mcp', (_req, res) => { res.set('Allow', 'POST'); rpcError(res, 405, -32000, 'Method not allowed'); });

  app.use((_req, res) => res.status(404).json({ error: 'Not found' }));
  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    if (err?.type === 'entity.parse.failed') return rpcError(res, 400, -32700, 'Parse error');
    if (err?.type === 'entity.too.large') return rpcError(res, 413, -32000, 'Request too large');
    logError('unhandled', err);
    return rpcError(res, 500, -32603, 'Internal server error');
  });
  return app;
}
