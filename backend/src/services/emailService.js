/**
 * Email Service
 * Reusable email sending utility using Nodemailer + Gmail
 */
import nodemailer from 'nodemailer';

const createTransporter = () => {
  if (!process.env.GMAIL_USER || !process.env.GMAIL_APP_PASSWORD) {
    throw new Error('Email not configured. Set GMAIL_USER and GMAIL_APP_PASSWORD in .env');
  }
  return nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: process.env.GMAIL_USER,
      pass: String(process.env.GMAIL_APP_PASSWORD).replace(/\s+/g, ''),   // Google shows it as "abcd efgh ijkl mnop"
    },
  });
};

/** Turns the raw mail-server error into something the person using the app can act on. */
const explainMailError = (err) => {
  if (err.code === 'EAUTH' || err.responseCode === 535) {
    return 'Gmail rejected the login. GMAIL_USER or GMAIL_APP_PASSWORD in backend/.env is wrong or revoked. '
      + 'Turn on 2-Step Verification for that Google account, create an App Password at https://myaccount.google.com/apppasswords, '
      + 'put the 16 letters (no spaces) in GMAIL_APP_PASSWORD, and restart the backend.';
  }
  if (['ECONNECTION', 'ETIMEDOUT', 'ESOCKET', 'EDNS'].includes(err.code)) return 'Could not reach the Gmail server. Check the internet connection and try again.';
  return err.message;
};

export const sendEmail = async ({ to, subject, html, text }) => {
  const transporter = createTransporter();
  try {
    return await transporter.sendMail({
      from: `"Talent Pool Team" <${process.env.GMAIL_USER}>`,
      to,
      subject,
      html,
      text: text || html.replace(/<[^>]*>/g, ''),
    });
  } catch (err) {
    throw Object.assign(new Error(explainMailError(err)), { status: 502 });
  }
};

/**
 * Build a beautiful HTML email for test link
 */
export const buildTestLinkEmail = ({
  candidateName,
  interviewerName,
  testDate,
  testTime,
  testDurationMinutes,
  categoryNames,
  difficultyLevels,
  maxQuestion,
  testLink,
  companyName = 'Talent Pool',
}) => {
  const formattedDate = testDate
    ? new Date(testDate + 'T00:00:00').toLocaleDateString('en-US', {
        weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
      })
    : 'As Scheduled';

  const categoriesHtml = categoryNames?.length
    ? categoryNames.map(n => `<span style="display:inline-block;background:#dbeafe;color:#1d4ed8;padding:3px 10px;border-radius:12px;font-size:13px;margin:2px 3px 2px 0;">${n}</span>`).join('')
    : '<span style="color:#94a3b8;">All Categories</span>';

  const difficultiesHtml = difficultyLevels?.length
    ? difficultyLevels.map(d => {
        const colorMap = {
          EASY: 'background:#dcfce7;color:#15803d;',
          MEDIUM: 'background:#fef9c3;color:#a16207;',
          HARD: 'background:#fee2e2;color:#b91c1c;',
        };
        return `<span style="display:inline-block;${colorMap[d] || ''}padding:3px 10px;border-radius:12px;font-size:13px;margin:2px 3px 2px 0;">${d}</span>`;
      }).join('')
    : '<span style="color:#94a3b8;">All Levels</span>';

  const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <title>Online Test Invitation</title>
</head>
<body style="margin:0;padding:0;font-family:'Segoe UI',Arial,sans-serif;background:#f1f5f9;">

  <!-- Wrapper -->
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9;padding:32px 16px;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.08);">

          <!-- Header -->
          <tr>
            <td style="background:linear-gradient(135deg,#1e40af 0%,#3b82f6 100%);padding:36px 40px;text-align:center;">
              <div style="display:inline-flex;align-items:center;justify-content:center;width:56px;height:56px;background:rgba(255,255,255,0.15);border-radius:14px;margin-bottom:16px;">
                <span style="font-size:28px;">📋</span>
              </div>
              <h1 style="margin:0;color:#ffffff;font-size:26px;font-weight:700;letter-spacing:-0.3px;">Online Test Invitation</h1>
              <p style="margin:8px 0 0;color:#bfdbfe;font-size:15px;">${companyName}</p>
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td style="padding:36px 40px;">

              <!-- Greeting -->
              <p style="margin:0 0 20px;font-size:16px;color:#1e293b;font-weight:600;">
                Dear <span style="color:#2563eb;">${candidateName}</span>,
              </p>
              <p style="margin:0 0 24px;font-size:15px;color:#475569;line-height:1.7;">
                You have been scheduled for an <strong>online assessment test</strong>. Please review the details below and click the button to begin your test at the scheduled time.
              </p>

              <!-- Details Card -->
              <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:24px;margin-bottom:28px;">
                <h2 style="margin:0 0 20px;font-size:16px;color:#0f172a;font-weight:700;border-bottom:1px solid #e2e8f0;padding-bottom:12px;">
                  📅 Test Details
                </h2>

                <table width="100%" cellpadding="0" cellspacing="0">
                  <tr>
                    <td style="padding:8px 0;vertical-align:top;width:140px;">
                      <span style="font-size:13px;color:#64748b;font-weight:600;">Date</span>
                    </td>
                    <td style="padding:8px 0;vertical-align:top;">
                      <span style="font-size:14px;color:#1e293b;font-weight:500;">${formattedDate}</span>
                    </td>
                  </tr>
                  <tr>
                    <td style="padding:8px 0;vertical-align:top;">
                      <span style="font-size:13px;color:#64748b;font-weight:600;">Time</span>
                    </td>
                    <td style="padding:8px 0;vertical-align:top;">
                      <span style="font-size:14px;color:#1e293b;font-weight:500;">${testTime || 'As Scheduled'}</span>
                    </td>
                  </tr>
                  <tr>
                    <td style="padding:8px 0;vertical-align:top;">
                      <span style="font-size:13px;color:#64748b;font-weight:600;">Duration</span>
                    </td>
                    <td style="padding:8px 0;vertical-align:top;">
                      <span style="font-size:14px;color:#1e293b;font-weight:500;">${testDurationMinutes || 60} minutes</span>
                    </td>
                  </tr>
                  <tr>
                    <td style="padding:8px 0;vertical-align:top;">
                      <span style="font-size:13px;color:#64748b;font-weight:600;">Questions</span>
                    </td>
                    <td style="padding:8px 0;vertical-align:top;">
                      <span style="font-size:14px;color:#1e293b;font-weight:500;">${maxQuestion || 10} questions</span>
                    </td>
                  </tr>
                  <tr>
                    <td style="padding:8px 0;vertical-align:top;">
                      <span style="font-size:13px;color:#64748b;font-weight:600;">Interviewer</span>
                    </td>
                    <td style="padding:8px 0;vertical-align:top;">
                      <span style="font-size:14px;color:#1e293b;font-weight:500;">${interviewerName || 'HR Team'}</span>
                    </td>
                  </tr>
                  <tr>
                    <td style="padding:8px 0;vertical-align:top;">
                      <span style="font-size:13px;color:#64748b;font-weight:600;">Topics</span>
                    </td>
                    <td style="padding:8px 0;vertical-align:top;">
                      ${categoriesHtml}
                    </td>
                  </tr>
                  <tr>
                    <td style="padding:8px 0;vertical-align:top;">
                      <span style="font-size:13px;color:#64748b;font-weight:600;">Difficulty</span>
                    </td>
                    <td style="padding:8px 0;vertical-align:top;">
                      ${difficultiesHtml}
                    </td>
                  </tr>
                </table>
              </div>

              <!-- CTA Button -->
              <div style="text-align:center;margin:32px 0;">
                <a href="${testLink}" target="_blank"
                  style="display:inline-block;background:linear-gradient(135deg,#2563eb,#1d4ed8);color:#ffffff;text-decoration:none;padding:16px 40px;border-radius:10px;font-size:16px;font-weight:700;letter-spacing:0.3px;box-shadow:0 4px 14px rgba(37,99,235,0.4);">
                  🚀 &nbsp; Start My Test
                </a>
                <p style="margin:14px 0 0;font-size:12px;color:#94a3b8;">
                  Or copy this link: <a href="${testLink}" style="color:#2563eb;word-break:break-all;">${testLink}</a>
                </p>
              </div>

              <!-- Instructions -->
              <div style="background:#fffbeb;border:1px solid #fde68a;border-radius:10px;padding:20px;margin-bottom:24px;">
                <h3 style="margin:0 0 12px;font-size:14px;color:#92400e;font-weight:700;">⚠️ Important Instructions</h3>
                <ul style="margin:0;padding:0 0 0 18px;color:#78350f;font-size:13px;line-height:1.9;">
                  <li>Use a stable internet connection throughout the test.</li>
                  <li>Do not close or refresh the browser during the test.</li>
                  <li>Do not switch to other browser tabs — this may be flagged.</li>
                  <li>Ensure your browser allows pop-ups for the test portal.</li>
                  <li>The test must be completed in one sitting within the time limit.</li>
                  <li>Contact us immediately if you face any technical issues.</li>
                </ul>
              </div>

              <!-- Footer message -->
              <p style="margin:0;font-size:14px;color:#64748b;line-height:1.7;">
                If you have any questions or need assistance, please reply to this email or contact your interviewer <strong>${interviewerName || 'HR Team'}</strong>.
              </p>
              <p style="margin:16px 0 0;font-size:14px;color:#64748b;">
                We wish you all the best! 🎯
              </p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background:#f8fafc;border-top:1px solid #e2e8f0;padding:24px 40px;text-align:center;">
              <p style="margin:0;font-size:13px;color:#94a3b8;">
                This email was sent by <strong style="color:#64748b;">${companyName}</strong> · Talent Pool Management System
              </p>
              <p style="margin:6px 0 0;font-size:12px;color:#cbd5e1;">
                Please do not reply to this automated message.
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>

</body>
</html>`;

  return html;
};

const esc = (v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/**
 * The candidate's saved resume details as a clean HTML email (used by Resume Customizer, "Send").
 * Every value comes from the database and is HTML-escaped.
 */
export const buildResumeEmail = (c, { companyName = 'Talent Pool' } = {}) => {
  const section = (title, body) => (body
    ? `<h3 style="margin:22px 0 8px;font-size:15px;color:#1d4ed8;border-bottom:1px solid #e2e8f0;padding-bottom:4px;">${esc(title)}</h3>${body}`
    : '');
  const list = (items) => (items.length ? `<ul style="margin:6px 0 0;padding-left:20px;color:#334155;font-size:14px;line-height:1.6;">${items.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>` : '');
  const contact = [c.email, c.phone, c.location, c.linkedin, c.github, c.portfolio].filter(Boolean).map(esc).join(' &nbsp;|&nbsp; ');
  const skills = [...(c.skills || []), ...(c.softSkills || [])];
  const experience = (c.experience || []).map((e) => `
    <div style="margin-bottom:12px;">
      <div style="font-weight:600;color:#0f172a;font-size:14px;">${esc(e.position)}${e.company ? ` &middot; ${esc(e.company)}` : ''}</div>
      <div style="color:#64748b;font-size:12px;">${esc(e.duration)}</div>
      ${e.description ? `<div style="color:#334155;font-size:14px;margin-top:4px;">${esc(e.description)}</div>` : ''}
      ${list(e.achievements || [])}
    </div>`).join('');
  const education = (c.education || []).map((e) => `
    <div style="margin-bottom:8px;font-size:14px;color:#334155;">
      <strong>${esc(e.degree)}</strong>${e.institution ? `, ${esc(e.institution)}` : ''}
      <span style="color:#64748b;"> ${[e.year, e.score].filter(Boolean).map(esc).join(' &middot; ')}</span>
    </div>`).join('');
  const projects = (c.projects || []).map((p) => `
    <div style="margin-bottom:10px;">
      <div style="font-weight:600;color:#0f172a;font-size:14px;">${esc(p.title)}${(p.technologies || []).length ? ` <span style="font-weight:400;color:#64748b;">(${(p.technologies || []).map(esc).join(', ')})</span>` : ''}</div>
      ${p.description ? `<div style="color:#334155;font-size:14px;">${esc(p.description)}</div>` : ''}
      ${list(p.details || [])}
    </div>`).join('');
  return `<!DOCTYPE html><html><body style="margin:0;padding:24px;background:#f1f5f9;font-family:Segoe UI,Arial,sans-serif;">
  <div style="max-width:680px;margin:0 auto;background:#ffffff;border-radius:12px;padding:32px;">
    <h1 style="margin:0;font-size:24px;color:#0f172a;">${esc(c.name)}</h1>
    ${c.title ? `<div style="font-size:15px;color:#2563eb;margin-top:2px;">${esc(c.title)}${c.totalExperience ? ` &middot; ${esc(c.totalExperience)}` : ''}</div>` : ''}
    <div style="font-size:13px;color:#64748b;margin-top:6px;">${contact}</div>
    ${section('Summary', c.professionalSummary ? `<p style="margin:0;font-size:14px;color:#334155;line-height:1.6;">${esc(c.professionalSummary)}</p>` : '')}
    ${section('Skills', skills.length ? `<p style="margin:0;font-size:14px;color:#334155;">${skills.map(esc).join(' &middot; ')}</p>` : '')}
    ${section('Experience', experience)}
    ${section('Education', education)}
    ${section('Projects', projects)}
    ${section('Certifications', list((c.certifications || []).map((x) => (typeof x === 'string' ? x : x?.name || ''))))}
    ${section('Achievements', list(c.achievements || []))}
    <p style="margin:28px 0 0;font-size:12px;color:#94a3b8;border-top:1px solid #e2e8f0;padding-top:12px;">Sent by ${esc(companyName)}</p>
  </div></body></html>`;
};
