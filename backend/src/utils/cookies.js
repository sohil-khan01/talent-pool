/**
 * Login cookie. The JWT is stored in an httpOnly cookie named "token", so the browser sends it with every
 * request automatically and page scripts (including any injected by XSS) cannot read it.
 *
 * Environment:
 *   COOKIE_SECURE=true      send only over HTTPS (default: on when NODE_ENV=production)
 *   COOKIE_SAMESITE=lax     lax (default) | strict | none. Use "none" together with HTTPS only when the
 *                           frontend and the API are on different sites.
 *   COOKIE_DOMAIN=...       optional, e.g. .example.com
 */
export const AUTH_COOKIE = 'token';

const UNITS = { s: 1_000, m: 60_000, h: 3_600_000, d: 86_400_000 };

/** "30d" / "12h" / "3600" (seconds) -> milliseconds. Falls back to 30 days. */
export const lifetimeMs = (value = process.env.JWT_EXPIRE || '30d') => {
  const m = String(value).trim().match(/^(\d+)\s*([smhd])?$/i);
  if (!m) return 30 * UNITS.d;
  return Number(m[1]) * (m[2] ? UNITS[m[2].toLowerCase()] : UNITS.s);
};

const baseOptions = () => {
  const sameSite = ['lax', 'strict', 'none'].includes((process.env.COOKIE_SAMESITE || '').toLowerCase())
    ? process.env.COOKIE_SAMESITE.toLowerCase()
    : 'lax';
  const secure = process.env.COOKIE_SECURE
    ? process.env.COOKIE_SECURE === 'true'
    : process.env.NODE_ENV === 'production' || sameSite === 'none';
  return {
    httpOnly: true,
    sameSite,
    secure,
    path: '/',
    ...(process.env.COOKIE_DOMAIN ? { domain: process.env.COOKIE_DOMAIN } : {}),
  };
};

export const setAuthCookie = (res, token) => {
  res.cookie(AUTH_COOKIE, token, { ...baseOptions(), maxAge: lifetimeMs() });
};

export const clearAuthCookie = (res) => {
  res.clearCookie(AUTH_COOKIE, baseOptions());
};

/** Reads one cookie from the request without needing the cookie-parser package. */
export const readCookie = (req, name) => {
  const header = req.headers?.cookie;
  if (!header) return null;
  for (const part of header.split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === name) {
      try { return decodeURIComponent(part.slice(i + 1).trim()); } catch { return null; }
    }
  }
  return null;
};
