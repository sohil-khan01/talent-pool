const jwt = require('jsonwebtoken');
const { JWT_SECRET } = require('../config/jwt');

/**
 * Extract token from Authorization header
 */
const extractTokenFromHeader = (header) => {
  if (!header) return null;
  const parts = header.split(' ');
  return parts.length === 2 && parts[0] === 'Bearer' ? parts[1] : null;
};

/**
 * Get token expiration time in seconds
 */
const getTokenExpiration = () => {
  const expireStr = process.env.JWT_EXPIRE || '24h';
  
  if (expireStr.endsWith('h')) {
    return parseInt(expireStr) * 60 * 60;
  } else if (expireStr.endsWith('m')) {
    return parseInt(expireStr) * 60;
  } else if (expireStr.endsWith('s')) {
    return parseInt(expireStr);
  }
  
  return 86400; // Default 24 hours
};

/**
 * Create token payload
 */
const createTokenPayload = (user) => {
  return {
    id: user._id,
    username: user.username,
    email: user.email,
    role: user.role,
    department: user.department,
    iat: Math.floor(Date.now() / 1000)
  };
};

module.exports = {
  extractTokenFromHeader,
  getTokenExpiration,
  createTokenPayload
};
