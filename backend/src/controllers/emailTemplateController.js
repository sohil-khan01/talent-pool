import mongoose from 'mongoose';
import { EmailTemplate } from '../models/EmailTemplate.js';
import { Candidate } from '../models/Candidate.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { sendEmail } from '../services/emailService.js';

const isId = (id) => !!id && id !== 'undefined' && id !== 'null' && mongoose.Types.ObjectId.isValid(id);
const esc = (v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// GET /email-templates/all
export const getAll = asyncHandler(async (req, res) => {
  const templates = await EmailTemplate.find().sort({ createdAt: -1 });
  res.json(templates);
});

// POST /email-templates/create
export const create = asyncHandler(async (req, res) => {
  const { name, subject, body } = req.body;
  if (!name || !subject || !body) return res.status(400).json({ message: 'name, subject and body are required' });
  const template = await EmailTemplate.create({ name, subject, body, createdBy: isId(req.user?.id) ? req.user.id : undefined });
  res.status(201).json(template);
});

// PUT /email-templates/:id
export const update = asyncHandler(async (req, res) => {
  if (!isId(req.params.id)) return res.status(400).json({ message: 'Invalid template ID' });
  const { name, subject, body } = req.body || {};
  const template = await EmailTemplate.findByIdAndUpdate(req.params.id, { name, subject, body }, { new: true, omitUndefined: true, runValidators: true });
  if (!template) return res.status(404).json({ message: 'Template not found' });
  res.json(template);
});

// DELETE /email-templates/:id
export const deleteTemplate = asyncHandler(async (req, res) => {
  if (!isId(req.params.id)) return res.status(400).json({ message: 'Invalid template ID' });
  const template = await EmailTemplate.findByIdAndDelete(req.params.id);
  if (!template) return res.status(404).json({ message: 'Template not found' });
  res.json({ message: 'Template deleted' });
});

/**
 * POST /email-templates/send-bulk
 *   { candidateIds: [id...] | candidates: [id | email | {email,name}...], templateId?, subject?, body? }
 * Every candidate gets their own email ({{name}} is replaced), so nobody sees the other recipients.
 * Answers { success, successCount, failedCount, failures[] }. Nothing is reported as sent unless it was.
 */
export const sendBulk = asyncHandler(async (req, res) => {
  const { templateId, subject: manualSubject, body: manualBody } = req.body || {};
  const wanted = req.body?.candidateIds ?? req.body?.candidates;
  if (!Array.isArray(wanted) || wanted.length === 0) return res.status(400).json({ message: 'No candidates selected' });
  if (wanted.length > 500) return res.status(400).json({ message: 'You can email at most 500 candidates at once' });

  let subject = String(manualSubject || '').trim();
  let body = String(manualBody || '').trim();
  if (isId(templateId)) {
    const tpl = await EmailTemplate.findById(templateId);
    if (tpl) { subject = tpl.subject; body = tpl.body; }
  }
  if (!body) return res.status(400).json({ message: 'Email body is required' });
  if (!subject) subject = 'Message from Talent Pool';

  // Resolve every entry to { name, email }
  const ids = wanted.filter((w) => typeof w === 'string' && isId(w));
  const known = new Map((await Candidate.find({ _id: { $in: ids } }).select('name email').lean()).map((c) => [String(c._id), c]));
  const recipients = [];
  for (const w of wanted) {
    if (typeof w === 'string' && known.has(w)) recipients.push({ name: known.get(w).name, email: known.get(w).email });
    else if (typeof w === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(w)) recipients.push({ name: '', email: w });
    else if (w && typeof w === 'object' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(w.email || '')) recipients.push({ name: w.name || '', email: w.email });
  }
  if (!recipients.length) return res.status(400).json({ message: 'None of the selected candidates has a valid email address' });

  if (!process.env.GMAIL_USER || !process.env.GMAIL_APP_PASSWORD) {
    return res.status(503).json({ success: false, message: 'Email is not configured on the server (GMAIL_USER and GMAIL_APP_PASSWORD).' });
  }

  const looksLikeHtml = /<\/?[a-z][\s\S]*>/i.test(body);
  let successCount = 0;
  const failures = [];
  for (const r of recipients) {
    const personal = (text) => text.replace(/\{\{\s*name\s*\}\}/gi, r.name || 'there');
    const html = looksLikeHtml ? personal(body) : `<div style="font-family:Segoe UI,Arial,sans-serif;font-size:14px;line-height:1.6;white-space:pre-wrap;">${esc(personal(body))}</div>`;
    try {
      await sendEmail({ to: r.email, subject: personal(subject), html });
      successCount += 1;
    } catch (err) {
      failures.push({ email: r.email, error: err.message });
    }
  }
  const failedCount = failures.length;
  res.status(successCount ? 200 : 502).json({
    success: successCount > 0,
    successCount,
    failedCount,
    failures,
    message: failedCount ? `Sent to ${successCount}, failed for ${failedCount}` : `Email sent to ${successCount} candidate(s)`,
    error: successCount ? undefined : `No email could be sent: ${failures[0]?.error || 'unknown error'}`,
  });
});
