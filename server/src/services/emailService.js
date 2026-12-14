const nodemailer = require('nodemailer');
const { env } = require('../config/env');

const enabled = () => Boolean(env.smtp.host && env.smtp.from);

async function sendMail({ to, subject, text }) {
  if (!enabled()) return false;
  const transport = nodemailer.createTransport({ host: env.smtp.host, port: env.smtp.port, secure: env.smtp.port === 465, auth: env.smtp.user ? { user: env.smtp.user, pass: env.smtp.pass } : undefined });
  await transport.sendMail({ from: env.smtp.from, to, subject, text });
  return true;
}
module.exports = { sendMail, enabled };
