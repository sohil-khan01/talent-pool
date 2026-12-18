/**
 * Turns an uploaded resume file into plain text.
 *
 * The file type is decided from the file's own first bytes, not from the browser-supplied
 * mime type or extension (those are often wrong, e.g. a .docx sent as application/octet-stream).
 *
 * Supported : PDF (with a text layer), DOCX, RTF, plain text
 * Not supported (clear error): scanned/image-only PDFs, images, old binary .doc
 */
import mammoth from 'mammoth';
// Import the library file directly. The package's index.js runs a debug routine that
// tries to open a test PDF from the current directory when it is loaded through ESM.
import pdf from 'pdf-parse/lib/pdf-parse.js';
import { extractText as unpdfExtractText, getDocumentProxy } from 'unpdf';

/**
 * pdf-parse bundles pdf.js 1.10 (2017), which fails on many newer PDFs (Canva, recent Word,
 * Google Docs exports) with errors like "Invalid number: s". It is tried first so files it can
 * read keep producing the same text; anything it cannot read goes through current pdf.js (unpdf).
 */
const readPdfText = async (buffer) => {
  let firstError;
  try {
    const text = (await pdf(buffer)).text || '';
    if (text.trim().length >= 30) return text;
  } catch (err) {
    firstError = err;
  }
  try {
    const doc = await getDocumentProxy(new Uint8Array(buffer));
    const { text } = await unpdfExtractText(doc, { mergePages: false });
    return (Array.isArray(text) ? text.join('\n\n') : text) || '';
  } catch (err) {
    throw firstError || err;
  }
};

export class ResumeReadError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ResumeReadError';
    this.status = 400;
  }
}

const startsWith = (buf, bytes) => buf.length >= bytes.length && bytes.every((b, i) => buf[i] === b);

export const detectKind = (buffer) => {
  if (startsWith(buffer, [0x25, 0x50, 0x44, 0x46])) return 'pdf';                         // %PDF
  if (startsWith(buffer, [0x50, 0x4b, 0x03, 0x04])) return 'docx';                        // zip container
  if (startsWith(buffer, [0xd0, 0xcf, 0x11, 0xe0])) return 'doc';                         // legacy Word (OLE2)
  if (buffer.subarray(0, 5).toString('latin1') === '{\\rtf') return 'rtf';
  if (
    startsWith(buffer, [0x89, 0x50, 0x4e, 0x47]) ||                                       // PNG
    startsWith(buffer, [0xff, 0xd8, 0xff]) ||                                             // JPEG
    startsWith(buffer, [0x47, 0x49, 0x46, 0x38]) ||                                       // GIF
    startsWith(buffer, [0x42, 0x4d]) ||                                                   // BMP
    (buffer.subarray(0, 4).toString('latin1') === 'RIFF' && buffer.subarray(8, 12).toString('latin1') === 'WEBP')
  ) return 'image';
  return buffer.subarray(0, 4096).includes(0) ? 'binary' : 'text';
};

/** Normalises the text coming out of PDF/Word so the parser sees clean lines. */
export const cleanText = (raw = '') =>
  String(raw)
    .replace(/\r\n?/g, '\n')
    .replace(/[\u00A0\u2007\u202F]/g, ' ')                  // non-breaking spaces
    .replace(/[\u200B-\u200D\u2060\uFEFF]/g, '')            // zero-width characters
    .replace(/\uFB01/g, 'fi').replace(/\uFB02/g, 'fl')      // ligatures
    .replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"')
    .replace(/^[ \t]*[\uE000-\uF8FF][ \t]*/gm, '• ')        // Word/Symbol-font bullets at line start
    .replace(/[\uE000-\uF8FF]/g, ' ')                       // any other private-use glyphs
    .replace(/[ \t]+$/gm, '')
    .replace(/\n{4,}/g, '\n\n\n')
    .trim();

const rtfToText = (rtf) => {
  let s = rtf;
  s = s.replace(/\{\\\*[^{}]*(?:\{[^{}]*\}[^{}]*)*\}/g, '');          // {\* ...} destinations
  s = s.replace(/\{\\(?:fonttbl|colortbl|stylesheet|info|pict)[^]*?\n?\}/g, '');
  s = s.replace(/\\par[d]?\b ?/g, '\n').replace(/\\line\b ?/g, '\n').replace(/\\tab\b ?/g, '\t');
  s = s.replace(/\\'([0-9a-fA-F]{2})/g, (_, h) => String.fromCharCode(parseInt(h, 16)));
  s = s.replace(/\\u(-?\d+)\??/g, (_, n) => String.fromCharCode(n < 0 ? Number(n) + 65536 : Number(n)));
  s = s.replace(/\\[a-zA-Z]+-?\d* ?/g, '');                            // remaining control words
  s = s.replace(/\\([\\{}])/g, '$1').replace(/[{}]/g, '');
  return s;
};

/**
 * @param {Buffer} buffer file contents
 * @returns {Promise<string>} cleaned text (throws ResumeReadError when the file cannot be read)
 */
export const extractResumeText = async (buffer) => {
  if (!buffer || buffer.length === 0) throw new ResumeReadError('The uploaded file is empty.');
  const kind = detectKind(buffer);
  let text = '';

  try {
    if (kind === 'pdf') {
      text = await readPdfText(buffer);
      if (text.trim().length < 30) {
        throw new ResumeReadError('This PDF has no selectable text (it looks like a scanned image). Please upload a text-based PDF or a DOCX file.');
      }
    } else if (kind === 'docx') {
      text = (await mammoth.extractRawText({ buffer })).value || '';
    } else if (kind === 'rtf') {
      text = rtfToText(buffer.toString('latin1'));
    } else if (kind === 'text') {
      text = buffer.toString('utf8');
    } else if (kind === 'doc') {
      throw new ResumeReadError('Old .doc files cannot be read. Please save the resume as .docx or PDF and upload it again.');
    } else if (kind === 'image') {
      throw new ResumeReadError('Image resumes cannot be read automatically. Please upload a PDF or DOCX file.');
    } else {
      throw new ResumeReadError('This file type is not supported. Please upload a PDF, DOCX, RTF or TXT resume.');
    }
  } catch (err) {
    if (err instanceof ResumeReadError) throw err;
    throw new ResumeReadError(`Could not read this ${kind.toUpperCase()} file (${err.message}). Please check that it opens normally and try again.`);
  }

  text = cleanText(text);
  if (text.length < 30) throw new ResumeReadError('No readable text was found in this resume.');
  return text;
};
