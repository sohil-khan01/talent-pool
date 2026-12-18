import fs from 'fs';
import path from 'path';
import sharp from 'sharp';
import { PHOTO_MAX_BYTES } from './uploadRules.js';

// Paths are relative to the backend folder (the server's working directory) and are stored
// in the database as-is, e.g. "uploads/resumes/abc.pdf".
const UPLOAD_ROOT = 'uploads';
const PROFILE_DIR = path.join(UPLOAD_ROOT, 'profiles');
const RESUME_DIR  = path.join(UPLOAD_ROOT, 'resumes');

// Ensure directories exist on startup
export const ensureUploadDirs = () => {
  [UPLOAD_ROOT, PROFILE_DIR, RESUME_DIR].forEach(dir => {
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  });
};

ensureUploadDirs();

const uploadError = (message, status) => Object.assign(new Error(message), { status });

const uniqueName = (ext) => `${Date.now()}-${Math.random().toString(36).slice(2)}${ext}`;

/**
 * Writes the file and checks it on disk. If the write fails or the size on disk does not match,
 * the partial file is removed and an error is thrown, so no caller ever stores a path to a file
 * that does not exist. Returns the path with forward slashes.
 */
const writeVerified = async (filepath, buffer, what) => {
  try {
    await fs.promises.writeFile(filepath, buffer);
    const { size } = await fs.promises.stat(filepath);
    if (size !== buffer.length) throw new Error(`size on disk ${size} does not match ${buffer.length}`);
  } catch (err) {
    await fs.promises.rm(filepath, { force: true }).catch(() => {});
    throw Object.assign(uploadError(`Could not save the ${what} on the server. Please try again.`, 500), { cause: err });
  }
  return filepath.replace(/\\/g, '/');
};

/**
 * Saves a resume (already checked by checkResumeFile) to uploads/resumes.
 * Returns the relative path stored in DB, e.g. "uploads/resumes/abc.pdf".
 */
export const saveResume = async (buffer, originalName) => {
  const ext = path.extname(originalName || '').toLowerCase() || '.pdf';
  const saved = await writeVerified(path.join(RESUME_DIR, uniqueName(ext)), buffer, 'resume');
  console.log(`📄 Resume saved: ${saved}  (${(buffer.length / 1024).toFixed(1)} KB)`);
  return saved;
};

/**
 * Validate, compress and save a profile image.
 * Output: WebP, 200×200 px, quality stepped down until ≤ 50 KB. Anything that cannot be decoded
 * as an image, or cannot be brought under the limit, is rejected rather than saved as-is.
 * The written file is checked on disk; if the check fails the file is removed and an error thrown,
 * so callers never store a path that does not exist.
 * Returns the relative file path stored in DB, e.g. "uploads/profiles/abc.webp"
 */
export const saveProfileImage = async (buffer) => {
  let output;
  let quality = 90;
  try {
    for (; quality >= 10; quality -= 10) {
      output = await sharp(buffer)
        .rotate() // respect phone EXIF orientation
        .resize(200, 200, { fit: 'cover', position: 'centre' })
        .webp({ quality })
        .toBuffer();
      if (output.length <= PHOTO_MAX_BYTES) break;
    }
  } catch (err) {
    throw uploadError('This file could not be read as an image. Please upload a JPG, PNG or WEBP photo.', 400);
  }
  if (output.length > PHOTO_MAX_BYTES) {
    throw uploadError(`Profile photo could not be compressed under ${PHOTO_MAX_BYTES / 1024} KB. Please use a simpler image.`, 413);
  }

  const saved = await writeVerified(path.join(PROFILE_DIR, uniqueName('.webp')), output, 'profile photo');
  console.log(`📸 Profile image saved: ${saved}  (${(output.length / 1024).toFixed(1)} KB, quality=${quality})`);
  return saved;
};

/**
 * Delete a file from disk safely (no error if missing).
 */
export const deleteFile = (relativePath) => {
  if (!relativePath) return;
  try {
    if (fs.existsSync(relativePath)) {
      fs.unlinkSync(relativePath);
      console.log(`🗑️  Deleted file: ${relativePath}`);
    }
  } catch (err) {
    console.warn(`Could not delete file ${relativePath}:`, err.message);
  }
};
