import { verifyToken } from '../config/jwt.js';
import { AUTH_COOKIE, readCookie } from '../utils/cookies.js';

const allowedOrigins = (process.env.FRONTEND_URLS || 'http://localhost:3000,http://localhost:5173,http://localhost:5174').split(',').map((o) => o.trim());
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * A request that is authenticated only by the login cookie could be forged by another website, so for
 * state-changing methods its Origin must be this server or one of the allowed front-end origins.
 */
const originAllowed = (req) => {
  const origin = req.headers.origin;
  if (!origin) return true;                                   // not a browser cross-site request
  try { if (new URL(origin).host === req.headers.host) return true; } catch { return false; }
  return allowedOrigins.includes(origin);
};

export const authenticateToken = (req, res, next) => {
  try {
    // The login cookie is the normal way; an Authorization: Bearer header still works for API clients
    const authHeader = req.headers['authorization'];
    const headerToken = authHeader && authHeader.split(' ')[1];
    const token = headerToken || readCookie(req, AUTH_COOKIE);

    if (!headerToken && token && !SAFE_METHODS.has(req.method) && !originAllowed(req)) {
      return res.status(403).json({ message: 'Request blocked: unexpected origin', error: 'BAD_ORIGIN' });
    }

    if (!token) {
      return res.status(401).json({
        message: 'Access token required',
        error: 'NO_TOKEN'
      });
    }

    const decoded = verifyToken(token);
    if (!decoded) {
      return res.status(401).json({
        message: 'Invalid or expired token',
        error: 'INVALID_TOKEN'
      });
    }

    // A candidate's test-portal token must never open the admin API
    if (decoded.role === 'CANDIDATE') {
      return res.status(403).json({ message: 'Candidate tokens cannot use this endpoint', error: 'FORBIDDEN' });
    }
    req.user = decoded;
    next();
  } catch (error) {
    return res.status(401).json({
      message: 'Token verification failed',
      error: error.message
    });
  }
};

/** Token issued by POST /api/public/test/login. Carries { candidateId, scheduleId } and nothing else is trusted from the client. */
export const authenticateCandidate = (req, res, next) => {
  const token = (req.headers['authorization'] || '').split(' ')[1];
  if (!token) return res.status(401).json({ message: 'Please sign in to the test portal first', error: 'NO_TOKEN' });
  const decoded = verifyToken(token);
  if (!decoded || decoded.role !== 'CANDIDATE' || !decoded.candidateId || !decoded.scheduleId) {
    return res.status(401).json({ message: 'Your test session has expired. Please sign in again.', error: 'INVALID_TOKEN' });
  }
  req.candidate = decoded;
  next();
};

export const authorize = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        message: 'Unauthorized',
        error: 'NO_USER'
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        message: 'Insufficient permissions',
        error: 'FORBIDDEN',
        requiredRole: allowedRoles
      });
    }

    next();
  };
};
