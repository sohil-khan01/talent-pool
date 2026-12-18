// Same limits as backend/src/utils/uploadRules.js. The server enforces them; these checks only
// give the user the answer before the upload starts.
export const RESUME_MAX_KB = 70;
export const RESUME_ACCEPT = '.pdf,.docx,.rtf,.txt';
export const RESUME_HINT = `Supported: PDF, DOCX, RTF, TXT (Max ${RESUME_MAX_KB} KB)`;

/** Returns an error message for a resume the server would reject, or null when it is fine. */
export const resumeFileError = (file) => {
  const ext = (file.name.match(/\.[^.]+$/)?.[0] || '').toLowerCase();
  if (!RESUME_ACCEPT.split(',').includes(ext)) return 'Invalid file type. Please upload a PDF, DOCX, RTF or TXT resume.';
  if (file.size > RESUME_MAX_KB * 1024) {
    return `Resume is ${(file.size / 1024).toFixed(1)} KB. The maximum allowed size is ${RESUME_MAX_KB} KB.`;
  }
  return null;
};
