import fs from 'fs';
import path from 'path';
import sharp from 'sharp';
import { PDFDocument } from 'pdf-lib';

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

  let quality = 90;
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

    // If still over 50KB, use quality 10 (best effort)
    const kb = (output.length / 1024).toFixed(1);
    
    fs.writeFileSync(filepath, output);
    console.log(`📸 Profile image saved: ${filename}  (${kb} KB, quality=${quality})`);
    return filepath.replace(/\\/g, '/');
    
  } catch (err) {
    console.error(`⚠️  Sharp could not process image (${err.message}). Saving original.`);
    // Fallback: save original
    const fallbackFilename = `${Date.now()}-${Math.random().toString(36).slice(2)}${path.extname(originalName) || '.jpg'}`;
    const fallbackPath = path.join(PROFILE_DIR, fallbackFilename);
    fs.writeFileSync(fallbackPath, buffer);
    return fallbackPath.replace(/\\/g, '/');
  }
};

/**
 * Compress and save a resume PDF to disk.
 * Automatically compresses PDF if over 50 KB using pdf-lib.
 * Returns the relative file path, e.g. "uploads/resumes/abc.pdf"
 */
export const saveResume = async (buffer, originalName, mimeType) => {
  const ext = path.extname(originalName) || '.pdf';
  const filename = `${Date.now()}-${Math.random().toString(36).slice(2)}${ext}`;
  const filepath = path.join(RESUME_DIR, filename);

  let finalBuffer = buffer;
  let originalKb = (buffer.length / 1024).toFixed(1);

  // Try to compress PDFs if over 50 KB
  if (mimeType === 'application/pdf' && buffer.length > 50 * 1024) {
    try {
      console.log(`📄 Compressing PDF: ${originalKb} KB → ...`);
      
      const pdfDoc = await PDFDocument.load(buffer);
      
      // Save with compression
      const compressedBuffer = await pdfDoc.save({
        useObjectStreams: false,
        addDefaultPage: false,
        objectsPerTick: 50,
      });

      finalBuffer = Buffer.from(compressedBuffer);
      const compressedKb = (finalBuffer.length / 1024).toFixed(1);
      
      console.log(`📄 PDF compressed: ${originalKb} KB → ${compressedKb} KB`);
    } catch (err) {
      console.warn(`⚠️  Could not compress PDF (${err.message}). Saving original.`);
      finalBuffer = buffer; // Use original if compression fails
    }
  }

  fs.writeFileSync(filepath, finalBuffer);
  const finalKb = (finalBuffer.length / 1024).toFixed(1);
  
  if (finalBuffer.length > 50 * 1024) {
    console.warn(`⚠️  Resume saved at ${finalKb} KB (exceeds 50 KB target): ${filename}`);
  } else {
    console.log(`📄 Resume saved: ${filename}  (${finalKb} KB)`);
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
