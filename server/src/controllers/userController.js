const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const { z, objectId, str } = require('../validators/common');
const { User, Project, Issue } = require('../models');
const { ROLE_LIST, ROLES, DONE_STATUSES } = require('../config/constants');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { ok, created } = require('../utils/response');
const { parsePagination, paginationMeta } = require('../utils/pagination');
const { escapeRegex } = require('../utils/helpers');
const { password, email } = require('../validators/authValidators');
const { env } = require('../config/env');
const activity = require('../services/activityService');
const { hashToken } = require('./authController');

exports.schemas = {
  create: z.object({ name: str(2, 80, 'Name'), email, role: z.enum(ROLE_LIST), password: password.optional() }),
  update: z.object({ name: str(2, 80, 'Name').optional(), role: z.enum(ROLE_LIST).optional(), email: email.optional() }),
  status: z.object({ isActive: z.boolean() }),
  list: z.object({ role: z.string().optional(), isActive: z.enum(['true', 'false']).optional(), q: z.string().max(80).optional(), page: z.coerce.number().optional(), limit: z.coerce.number().optional() }),
};

async function workloadFor(userIds, organization) {
  const rows = await Issue.aggregate([
    { $match: { organization, assignee: { $in: userIds } } },
    { $group: { _id: '$assignee', open: { $sum: { $cond: [{ $in: ['$status', DONE_STATUSES] }, 0, 1] } }, completed: { $sum: { $cond: [{ $in: ['$status', DONE_STATUSES] }, 1, 0] } } } },
  ]);
  const map = new Map(rows.map((r) => [String(r._id), r]));
  return (id) => ({ openIssues: (map.get(String(id)) || {}).open || 0, completedIssues: (map.get(String(id)) || {}).completed || 0 });
}

exports.list = asyncHandler(async (req, res) => {
  const q = req.validatedQuery;
  const filter = { organization: req.user.organization };
  if (q.role) filter.role = { $in: q.role.split(',') };
  if (q.isActive) filter.isActive = q.isActive === 'true';
  if (q.q) { const r = new RegExp(escapeRegex(q.q), 'i'); filter.$or = [{ name: r }, { email: r }]; }
  const pg = parsePagination(q, { defaultLimit: 50, maxLimit: 200 });
  const [users, total] = await Promise.all([User.find(filter).sort({ name: 1 }).skip(pg.skip).limit(pg.limit), User.countDocuments(filter)]);
  const ids = users.map((u) => u._id);
  const wl = await workloadFor(ids, req.user.organization);
  const projects = await Project.find({ organization: req.user.organization, $or: [{ members: { $in: ids } }, { owner: { $in: ids } }] }).select('name projectKey members owner').lean();
  const items = users.map((u) => ({
    ...u.toSafe(), ...wl(u._id),
    projects: projects.filter((p) => String(p.owner) === String(u._id) || p.members.some((m) => String(m) === String(u._id))).map((p) => ({ id: p._id, name: p.name, projectKey: p.projectKey })),
  }));
  return ok(res, { items, pagination: paginationMeta(pg, total) });
});

exports.get = asyncHandler(async (req, res) => {
  const user = await User.findOne({ _id: req.params.id, organization: req.user.organization });
  if (!user) throw ApiError.notFound('User not found');
  const wl = await workloadFor([user._id], req.user.organization);
  const projects = await Project.find({ organization: req.user.organization, $or: [{ members: user._id }, { owner: user._id }] }).select('name projectKey status');
  const recent = await Issue.find({ organization: req.user.organization, assignee: user._id }).sort({ updatedAt: -1 }).limit(8).select('issueKey title status priority dueDate');
  return ok(res, { user: { ...user.toSafe(), ...wl(user._id), projects, recentIssues: recent } });
});

exports.create = asyncHandler(async (req, res) => {
  const { name, email: mail, role } = req.body;
  if (await User.exists({ email: mail })) throw ApiError.conflict('A user with this email already exists');
  const generated = !req.body.password;
  const plain = req.body.password || `${crypto.randomBytes(9).toString('base64url')}a1`;
  const user = new User({ name, email: mail, role, organization: req.user.organization, passwordHash: await bcrypt.hash(plain, 12), passwordChangedAt: new Date(0) });
  let inviteLink;
  if (generated) {
    // Invite flow: the member sets their own password through a one-time link (shown to the admin; email is optional).
    const token = crypto.randomBytes(32).toString('hex');
    user.passwordResetTokenHash = hashToken(token);
    user.passwordResetExpires = new Date(Date.now() + 7 * 24 * 3600 * 1000);
    inviteLink = `${env.appBaseUrl}/reset-password?token=${token}`;
  }
  await user.save();
  await activity.log({ actor: req.user, action: 'user.created', entityType: 'User', entityId: user._id, organization: req.user.organization, summary: `Created user ${name} (${role})` });
  return created(res, { user: user.toSafe(), inviteLink }, generated ? 'Invitation created. Share the one-time link with the new member.' : 'User created');
});

exports.update = asyncHandler(async (req, res) => {
  const user = await User.findOne({ _id: req.params.id, organization: req.user.organization });
  if (!user) throw ApiError.notFound('User not found');
  const before = { name: user.name, role: user.role, email: user.email };
  if (req.body.role && req.body.role !== user.role) {
    if (String(user._id) === String(req.user._id)) throw ApiError.badRequest('You cannot change your own role');
    user.role = req.body.role;
  }
  if (req.body.email && req.body.email !== user.email) {
    if (await User.exists({ email: req.body.email, _id: { $ne: user._id } })) throw ApiError.conflict('A user with this email already exists');
    user.email = req.body.email;
  }
  if (req.body.name) user.name = req.body.name;
  await user.save();
  const changes = activity.diff(before, { name: user.name, role: user.role, email: user.email }, ['name', 'role', 'email']);
  await activity.log({ actor: req.user, action: changes.role ? 'user.role_changed' : 'user.updated', entityType: 'User', entityId: user._id, organization: req.user.organization, changes, summary: `Updated user ${user.name}` });
  return ok(res, { user: user.toSafe() }, 'User updated');
});

exports.setStatus = asyncHandler(async (req, res) => {
  const user = await User.findOne({ _id: req.params.id, organization: req.user.organization });
  if (!user) throw ApiError.notFound('User not found');
  if (String(user._id) === String(req.user._id)) throw ApiError.badRequest('You cannot deactivate your own account');
  if (!req.body.isActive && user.role === ROLES.ADMIN) {
    const admins = await User.countDocuments({ organization: req.user.organization, role: ROLES.ADMIN, isActive: true });
    if (admins <= 1) throw ApiError.badRequest('At least one active administrator is required');
  }
  user.isActive = req.body.isActive;
  await user.save();
  await activity.log({ actor: req.user, action: user.isActive ? 'user.activated' : 'user.deactivated', entityType: 'User', entityId: user._id, organization: req.user.organization, summary: `${user.isActive ? 'Activated' : 'Deactivated'} ${user.name}` });
  return ok(res, { user: user.toSafe() }, user.isActive ? 'Account activated' : 'Account deactivated');
});
