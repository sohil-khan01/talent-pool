const path = require('path');
const fs = require('fs');

/**
 * Create uploads directory if it doesn't exist
 */
const ensureUploadsDir = () => {
  const uploadsDir = path.join(__dirname, '../../uploads');
  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
  }
  return uploadsDir;
};

/**
 * Generate unique filename for uploads
 */
const generateUniqueFilename = (originalFilename) => {
  const timestamp = Date.now();
  const random = Math.floor(Math.random() * 10000);
  const ext = path.extname(originalFilename);
  const name = path.basename(originalFilename, ext);
  return `${name}-${timestamp}-${random}${ext}`;
};

/**
 * Placeholder replacement in email templates
 */
const replacePlaceholders = (template, data) => {
  let result = template;
  
  const placeholders = {
    '[Candidate Name]': data.candidateName || '',
    '[Position Name]': data.positionName || '',
    '[Company Name]': data.companyName || '',
    '[Interview Date & Time]': data.interviewDateTime || '',
    '[Interview Location]': data.interviewLocation || '',
    '[Test Link]': data.testLink || '',
    '[Candidate Email]': data.candidateEmail || '',
    '[Contact Person]': data.contactPerson || '',
    '[Department]': data.department || ''
  };
  
  Object.keys(placeholders).forEach(placeholder => {
    result = result.replace(new RegExp(placeholder, 'g'), placeholders[placeholder]);
  });
  
  return result;
};

/**
 * Format user response (exclude sensitive data)
 */
const formatUserResponse = (user) => {
  if (!user) return null;
  
  const userObj = user.toObject ? user.toObject() : user;
  delete userObj.password;
  return userObj;
};

/**
 * Calculate test percentage
 */
const calculateTestPercentage = (obtainedMarks, totalMarks) => {
  if (totalMarks === 0) return 0;
  return Math.round((obtainedMarks / totalMarks) * 100);
};

/**
 * Determine pass/fail based on percentage and passing criteria
 */
const determinePassStatus = (percentage, passingPercentage = 60) => {
  return percentage >= passingPercentage;
};

/**
 * Format timestamp to readable format
 */
const formatTimestamp = (date) => {
  if (!date) return null;
  return new Date(date).toLocaleString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  });
};

/**
 * Get time difference in seconds
 */
const getTimeDifferenceInSeconds = (startTime, endTime) => {
  const start = new Date(startTime).getTime();
  const end = new Date(endTime).getTime();
  return Math.floor((end - start) / 1000);
};

/**
 * Format duration (seconds to HH:MM:SS)
 */
const formatDuration = (seconds) => {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
};

/**
 * Generate random code (for test links, etc.)
 */
const generateRandomCode = (length = 8) => {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let code = '';
  for (let i = 0; i < length; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
};

/**
 * Validate file type
 */
const isValidFileType = (mimetype, allowedTypes = ['application/pdf', 'application/msword']) => {
  return allowedTypes.includes(mimetype);
};

/**
 * Get file extension from mimetype
 */
const getExtensionFromMimetype = (mimetype) => {
  const mimetypeMap = {
    'application/pdf': 'pdf',
    'application/msword': 'doc',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/gif': 'gif'
  };
  return mimetypeMap[mimetype] || 'bin';
};

module.exports = {
  ensureUploadsDir,
  generateUniqueFilename,
  replacePlaceholders,
  formatUserResponse,
  calculateTestPercentage,
  determinePassStatus,
  formatTimestamp,
  getTimeDifferenceInSeconds,
  formatDuration,
  generateRandomCode,
  isValidFileType,
  getExtensionFromMimetype
};
