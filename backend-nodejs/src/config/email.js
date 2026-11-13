const nodemailer = require('nodemailer');

/**
 * Create Gmail SMTP transporter
 */
const createTransporter = () => {
  const transporter = nodemailer.createTransport({
    service: 'gmail',
    host: 'smtp.gmail.com',
    port: 587,
    secure: false,
    auth: {
      user: process.env.GMAIL_USER,
      pass: process.env.GMAIL_APP_PASSWORD
    }
  });

  return transporter;
};

/**
 * Verify email configuration
 */
const verifyEmailConfig = async () => {
  try {
    if (!process.env.GMAIL_USER || !process.env.GMAIL_APP_PASSWORD) {
      console.warn('⚠️  Email configuration incomplete. Check GMAIL_USER and GMAIL_APP_PASSWORD');
      return false;
    }

    const transporter = createTransporter();
    await transporter.verify();
    console.log('✅ Email service verified');
    return true;
  } catch (error) {
    console.error('❌ Email service verification failed:', error.message);
    return false;
  }
};

/**
 * Send email
 * @param {Object} mailOptions - Email options {from, to, subject, html, attachments}
 */
const sendEmail = async (mailOptions) => {
  try {
    const transporter = createTransporter();

    // Set default from address
    if (!mailOptions.from) {
      mailOptions.from = `TPMS <${process.env.GMAIL_USER}>`;
    }

    const info = await transporter.sendMail(mailOptions);
    console.log('✅ Email sent:', info.response);
    return info;
  } catch (error) {
    console.error('❌ Email send failed:', error.message);
    throw error;
  }
};

module.exports = {
  createTransporter,
  verifyEmailConfig,
  sendEmail
};
