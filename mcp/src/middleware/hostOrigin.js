import { hostHeaderValidation } from '@modelcontextprotocol/sdk/server/middleware/hostHeaderValidation.js';
import { env } from '../config/env.js';
import { audit } from '../utils/audit.js';

export const LOOPBACK_HOSTNAMES = ['localhost', '127.0.0.1', '[::1]'];

/** Hostname of a Host header, parsed the same way the MCP SDK does (port removed, IPv6 kept in brackets). */
export const hostnameOf = (hostHeader) => {
  try { return new URL(`http://${hostHeader}`).hostname.toLowerCase(); } catch { return null; }
};

// Headers that tunnels and reverse proxies (ngrok, cloudflared, nginx ...) add to forwarded requests.
const FORWARDING_HEADERS = ['x-forwarded-for', 'x-forwarded-host', 'x-forwarded-proto', 'forwarded', 'x-real-ip', 'cf-connecting-ip', 'cf-ray', 'true-client-ip'];

/**
 * True only for a request made directly on this machine: loopback Host header, loopback socket and no
 * forwarding headers. Anything that came through ngrok, Cloudflare or another proxy is treated as remote,
 * even when the proxy rewrites the Host header to localhost.
 */
export const isDirectLocalRequest = (req) => {
  const name = hostnameOf(req.headers.host);
  const remote = String(req.socket?.remoteAddress || '');
  const loopbackSocket = remote === '127.0.0.1' || remote === '::1' || remote === '::ffff:127.0.0.1';
  return LOOPBACK_HOSTNAMES.includes(name) && loopbackSocket && !FORWARDING_HEADERS.some((h) => h in req.headers);
};

/** DNS-rebinding protection from the MCP SDK: exact hostnames from MCP_ALLOWED_HOSTS, any port, no wildcards. */
export const validateHost = () => hostHeaderValidation(env.allowedHosts);

/**
 * Browser Origin check (CSRF and DNS-rebinding defence): a request that carries an Origin must come from an
 * origin listed exactly in MCP_ALLOWED_ORIGINS (the built-in OAuth issuer origin is added automatically).
 * "null" and wildcards are never accepted. Rejections are audited with the offending Origin value.
 */
export function validateOrigin(req, res, next) {
  const origin = req.headers.origin;
  if (origin && !env.allowedOrigins.includes(origin)) {
    audit({
      event: 'origin_rejected', path: req.path, method: req.method,
      origin: String(origin).slice(0, 120), host: String(req.headers.host || '').slice(0, 120),
      fetchSite: String(req.headers['sec-fetch-site'] || '').slice(0, 20),
    });
    return res.status(403).json({ jsonrpc: '2.0', error: { code: -32000, message: 'Forbidden: origin not allowed' }, id: null });
  }
  next();
}
