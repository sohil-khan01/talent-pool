import nodemailer, { Transporter, SendMailOptions } from 'nodemailer';

export const createTransporter = (): Transporter => {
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

export const verifyEmailConfig = async (): Promise<boolean> => {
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
    console.error('❌ Email service verification failed:', error instanceof Error ? error.message : error);
    return false;
  }
};

export const sendEmail = async (mailOptions: SendMailOptions): Promise<any> => {
  try {
    const transporter = createTransporter();

    if (!mailOptions.from) {
      mailOptions.from = `TPMS <${process.env.GMAIL_USER}>`;
    }

    const info = await transporter.sendMail(mailOptions);
    console.log('✅ Email sent:', info.response);
    return info;
  } catch (error) {
    console.error('❌ Email send failed:', error instanceof Error ? error.message : error);
    throw error;
  }
};
