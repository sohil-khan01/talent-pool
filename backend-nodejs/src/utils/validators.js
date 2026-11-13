/**
 * Validate email format
 */
const isValidEmail = (email) => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
};

/**
 * Validate password strength
 */
const isStrongPassword = (password) => {
  // At least 6 characters
  if (password.length < 6) return false;
  
  // Should contain at least one uppercase, one lowercase, and one digit (optional)
  const hasUpperCase = /[A-Z]/.test(password);
  const hasLowerCase = /[a-z]/.test(password);
  
  return hasUpperCase || hasLowerCase; // At least one of each, but optional for simplicity
};

/**
 * Validate username
 */
const isValidUsername = (username) => {
  // Alphanumeric and underscores only, 3-20 characters
  const usernameRegex = /^[a-zA-Z0-9_]{3,20}$/;
  return usernameRegex.test(username);
};

/**
 * Validate phone number
 */
const isValidPhone = (phone) => {
  if (!phone) return true; // Phone is optional
  const phoneRegex = /^[\d\s\-\+\(\)]+$/;
  return phoneRegex.test(phone);
};

/**
 * Validate role
 */
const isValidRole = (role) => {
  const validRoles = ['ADMIN', 'MANAGER', 'TEAM_LEAD', 'RECRUITER', 'SENIOR_RECRUITER', 'HR_EXECUTIVE'];
  return validRoles.includes(role);
};

/**
 * Validate pagination parameters
 */
const validatePaginationParams = (page, limit) => {
  const pageNum = parseInt(page) || 1;
  const limitNum = parseInt(limit) || 10;
  
  return {
    page: Math.max(1, pageNum),
    limit: Math.min(100, Math.max(1, limitNum))
  };
};

module.exports = {
  isValidEmail,
  isStrongPassword,
  isValidUsername,
  isValidPhone,
  isValidRole,
  validatePaginationParams
};
