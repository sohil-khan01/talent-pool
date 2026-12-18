import path from 'path';

/** Largest resume that is accepted. */
export const RESUME_MAX_BYTES = 70 * 1024;
/** Largest stored profile photo (photos are compressed to fit, see saveProfileImage). */
export const PHOTO_MAX_BYTES = 50 * 1024;
/** Largest raw photo upload, before compression. */
export const PHOTO_UPLOAD_MAX_BYTES = 5 * 1024 * 1024;

const kb = (bytes) => `${(bytes / 1024).toFixed(1)} KB`;
const badUpload = (message, status = 400) => Object.assign(new Error(message), { status });

// Resume types the reader understands. The first bytes are checked too, so a renamed file is caught.
const RESUME_TYPES = {
  '.pdf':  { contentType: 'application/pdf', looksRight: (b) => b.subarray(0, 5).toString('latin1') === '%PDF-' },
  '.docx': { contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', looksRight: (b) => b[0] === 0x50 && b[1] === 0x4b },
  '.rtf':  { contentType: 'application/rtf', looksRight: (b) => b.subarray(0, 5).toString('latin1') === '{\\rtf' },
  '.txt':  { contentType: 'text/plain', looksRight: () => true },
};

/** Throws a 400/413 error unless the file is an accepted resume. Returns the content type to store. */
export const checkResumeFile = (file) => {
  const ext = path.extname(file?.originalname || '').toLowerCase();
  const type = RESUME_TYPES[ext];
  if (!type) throw badUpload('Resume must be a PDF, DOCX, RTF or TXT file.');
  if (!file.buffer?.length) throw badUpload('The resume file is empty.');
  if (file.buffer.length > RESUME_MAX_BYTES) {
    throw badUpload(`Resume is ${kb(file.buffer.length)}. The maximum allowed size is ${kb(RESUME_MAX_BYTES)}.`, 413);
  }
  if (!type.looksRight(file.buffer)) throw badUpload(`This file is not a valid ${ext.slice(1).toUpperCase()} file.`);
  return type.contentType;
};

/** Throws a 400 error unless the file claims to be an image. The image decoder checks the real contents. */
export const checkPhotoFile = (file) => {
  if (!file?.buffer?.length) throw badUpload('No image provided.');
  if (!/^image\/(jpeg|png|webp|gif|bmp|avif|heic|heif)$/i.test(file.mimetype || '')) {
    throw badUpload('Profile photo must be a JPG, PNG, WEBP or GIF image.');
  }
};
