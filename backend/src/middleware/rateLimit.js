/**
 * Tiny in-memory rate limiter for the public (no login) endpoints.
 * Allows `max` requests per `windowMs` for each client IP. One server process only, which is
 * all this app runs; use a shared store if it is ever scaled out.
 */
export const rateLimit = ({ windowMs = 60_000, max = 30, message = 'Too many requests. Please wait a minute and try again.' } = {}) => {
  const hits = new Map(); // ip -> { count, resetAt }
  const timer = setInterval(() => {
    const now = Date.now();
    for (const [ip, h] of hits) if (h.resetAt <= now) hits.delete(ip);
  }, windowMs);
  timer.unref();
  return (req, res, next) => {
    const now = Date.now();
    const ip = req.ip || req.socket?.remoteAddress || 'unknown';
    let h = hits.get(ip);
    if (!h || h.resetAt <= now) { h = { count: 0, resetAt: now + windowMs }; hits.set(ip, h); }
    h.count += 1;
    if (h.count > max) {
      res.set('Retry-After', String(Math.ceil((h.resetAt - now) / 1000)));
      return res.status(429).json({ message });
    }
    next();
  };
};
