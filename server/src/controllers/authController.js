const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { User, Organization } = require('../models');
const { env } = require('../config/env');
const { ROLES } = require('../config/constants');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { ok, created } = require('../utils/response');
const { COOKIE_NAME } = require('../middleware/authMiddleware');
const activity = require('../services/activityService');
const { ensureDefaultPolicies } = require('../services/slaService');
const email = require('../services/emailService');

const DAY = 24 * 3600 * 1000;
const hashToken = (t) => crypto.createHash('sha256').update(t).digest('hex');

function issueSession(res, user, remember) {
  const expiresIn = remember ? '30d' : '12h';
  const token = jwt.sign({ sub: String(user._id) }, env.jwtSecret, { expiresIn });
  // HttpOnly cookie: not readable by JavaScript, which limits the impact of XSS. SameSite=Lax + JSON-only API limits CSRF.
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true, secure: env.isProd, sameSite: 'lax', path: '/',
    ...(remember ? { maxAge: 30 * DAY } : { maxAge: 12 * 3600 * 1000 }),
  });
}

exports.register = asyncHandler(async (req, res) => {
  const { name, email: mail, password, organizationName } = req.body;
  if (await User.exists({ email: mail })) throw ApiError.conflict('An account with this email already exists');
  const passwordHash = await bcrypt.hash(password, 12);

  let org = await Organization.findOne().sort({ createdAt: 1 });
  let role = ROLES.QA;
  if (!org) {
    // First account bootstraps the organisation and becomes its Admin.
    org = await Organization.create({ name: organizationName || `${name}'s Organization` });
    await ensureDefaultPolicies(org._id);
    role = ROLES.ADMIN;
  } else if (!org.settings.publicRegistration) {
    throw ApiError.forbidden('Public registration is disabled. Ask an administrator to create your account.');
  }
  const user = await User.create({ name, email: mail, passwordHash, role, organization: org._id, passwordChangedAt: new Date(0) });
  await activity.log({ actor: user, action: 'user.registered', entityType: 'User', entityId: user._id, organization: org._id, summary: `${name} registered` });
  issueSession(res, user, false);
  return created(res, { user: user.toSafe() }, 'Account created');
});

exports.login = asyncHandler(async (req, res) => {
  const { email: mail, password, remember } = req.body;
  const user = await User.findOne({ email: mail }).select('+passwordHash');
  const valid = user && (await bcrypt.compare(password, user.passwordHash));
  if (!valid) throw ApiError.unauthorized('Incorrect email or password');
  if (!user.isActive) throw ApiError.forbidden('This account has been deactivated. Contact your administrator.');
  user.lastLoginAt = new Date();
  await user.save();
  await activity.log({ actor: user, action: 'auth.login', entityType: 'User', entityId: user._id, organization: user.organization, summary: `${user.name} signed in` });
  issueSession(res, user, Boolean(remember));
  return ok(res, { user: user.toSafe() }, 'Signed in');
});

exports.logout = asyncHandler(async (req, res) => {
  res.clearCookie(COOKIE_NAME, { httpOnly: true, secure: env.isProd, sameSite: 'lax', path: '/' });
  if (req.user) await activity.log({ actor: req.user, action: 'auth.logout', entityType: 'User', entityId: req.user._id, organization: req.user.organization, summary: `${req.user.name} signed out` });
  return ok(res, null, 'Signed out');
});

exports.me = asyncHandler(async (req, res) => ok(res, { user: req.user.toSafe() }));

exports.updateProfile = asyncHandler(async (req, res) => {
  const { name, avatar, notificationPrefs } = req.body;
  if (name) req.user.name = name;
  if (avatar !== undefined) req.user.avatar = avatar;
  if (notificationPrefs) {
    const current = Object.fromEntries(req.user.notificationPrefs || []);
    req.user.notificationPrefs = { ...current, ...notificationPrefs };
  }
  await req.user.save();
  return ok(res, { user: req.user.toSafe() }, 'Profile updated');
});

exports.changePassword = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select('+passwordHash');
  if (!(await bcrypt.compare(req.body.currentPassword, user.passwordHash))) throw ApiError.badRequest('Current password is incorrect');
  user.passwordHash = await bcrypt.hash(req.body.newPassword, 12);
  user.passwordChangedAt = new Date();
  await user.save();
  await activity.log({ actor: user, action: 'user.password_changed', entityType: 'User', entityId: user._id, organization: user.organization, summary: `${user.name} changed their password` });
  issueSession(res, user, false); // keep this browser signed in; every older token is now invalid
  return ok(res, null, 'Password updated');
});

exports.forgotPassword = asyncHandler(async (req, res) => {
  const generic = 'If an account exists for that email, a reset link has been sent.';
  const user = await User.findOne({ email: req.body.email, isActive: true });
  if (user) {
    const token = crypto.randomBytes(32).toString('hex');
    user.passwordResetTokenHash = hashToken(token);
    user.passwordResetExpires = new Date(Date.now() + 30 * 60 * 1000);
    await user.save();
    const link = `${env.appBaseUrl}/reset-password?token=${token}`;
    const sent = await email.sendMail({ to: user.email, subject: 'Reset your BUGTRACK PRO password', text: `Use this link within 30 minutes to set a new password:\n\n${link}\n\nIf you did not request this, ignore this email.` }).catch((e) => { console.error('[email] failed', e.message); return false; });
    if (!sent && !env.isProd && !env.isTest) console.log(`[dev] SMTP not configured. Password reset link for ${user.email}: ${link}`);
  }
  return ok(res, null, generic);
});

exports.resetPassword = asyncHandler(async (req, res) => {
  const user = await User.findOne({ passwordResetTokenHash: hashToken(req.body.token), passwordResetExpires: { $gt: new Date() } }).select('+passwordResetTokenHash +passwordResetExpires');
  if (!user) throw ApiError.badRequest('This reset link is invalid or has expired. Request a new one.');
  user.passwordHash = await bcrypt.hash(req.body.password, 12);
  user.passwordChangedAt = new Date();
  user.passwordResetTokenHash = undefined;
  user.passwordResetExpires = undefined;
  await user.save();
  await activity.log({ actor: user, action: 'user.password_reset', entityType: 'User', entityId: user._id, organization: user.organization, summary: `${user.name} reset their password` });
  return ok(res, null, 'Password updated. You can now sign in.');
});

exports.hashToken = hashToken;
