import { env } from './config/env.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';
import { createApp } from './app.js';
import { toolCount } from './createMcpServer.js';
import { SYNTHETIC_DB, syntheticUri } from './config/syntheticDb.js';

async function main() {
  if (!env.MCP_DEV_TOKEN && !env.oauthEnabled && !env.MCP_ALLOW_ANONYMOUS_SYNTHETIC) {
    throw new Error('No authentication configured: set MCP_DEV_TOKEN (local) and/or MCP_OAUTH_MODE=builtin with MCP_PUBLIC_URL in mcp/.env');
  }
  const synthetic = env.MCP_ALLOW_ANONYMOUS_SYNTHETIC || env.MCP_USE_SYNTHETIC_DB;
  const dbName = await connectDatabase(synthetic ? syntheticUri() : undefined);
  if (synthetic && dbName !== SYNTHETIC_DB) throw new Error('Synthetic mode must use the synthetic database');
  const server = createApp().listen(env.MCP_PORT, env.MCP_HOST, () => {
    const auth = [
      env.MCP_DEV_TOKEN && `dev-token(role ${env.MCP_DEV_ROLE}, localhost only)`,
      env.oauthMode === 'builtin' && `oauth(builtin, issuer ${env.oauthIssuer}, resource ${env.publicUrl})`,
      env.oauthMode === 'external' && `oauth(external, issuer ${env.oauthIssuer})`,
      env.MCP_ALLOW_ANONYMOUS_SYNTHETIC && `ANONYMOUS(role ${env.MCP_ANONYMOUS_ROLE}, synthetic DB only)`,
    ].filter(Boolean).join(' + ');
    console.log(`${env.MCP_SERVER_NAME} v${env.version} listening on http://${env.MCP_HOST}:${env.MCP_PORT}/mcp (health: /health)`);
    console.log(`database: ${dbName}${synthetic ? ' (SYNTHETIC)' : ''} | tools: ${toolCount} | read-only | auth: ${auth}`);
  });

  let closing = false;
  const shutdown = (signal) => {
    if (closing) return;
    closing = true;
    console.log(`${signal} received, shutting down`);
    const timer = setTimeout(() => process.exit(1), 8000);
    timer.unref();
    server.close(async () => { await disconnectDatabase().catch(() => {}); process.exit(0); });
    server.closeIdleConnections?.();
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

main().catch((err) => { console.error(`Startup failed: ${err.message}`); process.exit(1); });
