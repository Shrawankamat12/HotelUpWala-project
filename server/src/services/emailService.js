import nodemailer from 'nodemailer';
import env from '../config/env.js';
import logger from '../config/logger.js';

const transporter = env.EMAIL_HOST
  ? nodemailer.createTransport({ host: env.EMAIL_HOST, port: env.EMAIL_PORT, secure: env.EMAIL_PORT === 465, auth: env.EMAIL_USER ? { user: env.EMAIL_USER, pass: env.EMAIL_PASSWORD } : undefined })
  : nodemailer.createTransport({ jsonTransport: true }); // no SMTP configured: messages are logged / captured, not sent

/** In tests (and when SMTP is not configured) every message is captured here so flows can be asserted without a mail server. */
export const emailOutbox = [];

export async function sendMail({ to, subject, html, text }) {
  try {
    const info = await transporter.sendMail({ from: env.EMAIL_FROM, to, subject, html, text: text || html?.replace(/<[^>]+>/g, ' ') });
    if (!env.EMAIL_HOST) {
      if (!env.isProd) {
        emailOutbox.push({ to, subject, html, text });
        if (emailOutbox.length > 200) emailOutbox.shift();
      }
      if (!env.isTest) logger.info(`[email:not-sent (SMTP not configured)] to=${to} subject="${subject}"`);
    }
    return { sent: Boolean(env.EMAIL_HOST) || !env.isProd, messageId: info.messageId };
  } catch (e) {
    logger.error('Email failed', to, subject, e.message);
    return { sent: false, error: e.message };
  }
}
