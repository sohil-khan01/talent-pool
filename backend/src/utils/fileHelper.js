import fs from 'fs';
import path from 'path';
import sharp from 'sharp';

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

/**
 * Compress and save a profile image.
 * Output: WebP, max 200×200 px, quality stepped down until ≤ 50 KB.
 * Returns the relative file path stored in DB, e.g. "uploads/profiles/abc.webp"
 */
export const saveProfileImage = async (buffer, originalName) => {
  const filename = `${Date.now()}-${Math.random().toString(36).slice(2)}.webp`;
  const filepath = path.join(PROFILE_DIR, filename);

  let quality = 80;
  let output;

  try {
    // Step quality down until file is ≤ 50 KB (or quality hits 10)
    while (quality >= 10) {
      output = await sharp(buffer)
        .resize(200, 200, { fit: 'cover', position: 'centre' })
        .webp({ quality })
        .toBuffer();

      if (output.length <= 50 * 1024) break;
      quality -= 10;
    }
  } catch (err) {
    console.warn(`⚠️  Sharp could not process image (${err.message}). Saving original.`);
    // Fallback: save whatever buffer we got (original file)
    const fallbackFilename = `${Date.now()}-${Math.random().toString(36).slice(2)}${path.extname(originalName) || '.jpg'}`;
    const fallbackPath = path.join(PROFILE_DIR, fallbackFilename);
    fs.writeFileSync(fallbackPath, buffer);
    return fallbackPath.replace(/\\/g, '/');
  }

  fs.writeFileSync(filepath, output);
  const kb = (output.length / 1024).toFixed(1);
  console.log(`📸 Profile image saved: ${filename}  (${kb} KB, quality=${quality})`);
  return filepath.replace(/\\/g, '/');
};

/**
 * Save a resume PDF / DOCX to disk.
 * If the file is already ≤ 50 KB, save as-is.
 * Otherwise compress with gzip-level tricks or just cap at a warning.
 * Returns the relative file path, e.g. "uploads/resumes/abc.pdf"
 */
export const saveResume = async (buffer, originalName, mimeType) => {
  const ext      = path.extname(originalName) || '.pdf';
  const filename = `${Date.now()}-${Math.random().toString(36).slice(2)}${ext}`;
  const filepath = path.join(RESUME_DIR, filename);

  // For PDFs/Word docs we can't truly recompress without specialised libs.
  // We save the file as-is but log a warning if it exceeds 50 KB.
  fs.writeFileSync(filepath, buffer);

  const kb = (buffer.length / 1024).toFixed(1);
  if (buffer.length > 50 * 1024) {
    console.warn(`⚠️  Resume saved at ${kb} KB (exceeds 50 KB target): ${filename}`);
  } else {
    console.log(`📄 Resume saved: ${filename}  (${kb} KB)`);
  }

  return filepath.replace(/\\/g, '/');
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
