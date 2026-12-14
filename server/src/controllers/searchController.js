const { Project, Issue, User, Release, SavedFilter } = require('../models');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const { ok, created } = require('../utils/response');
const { escapeRegex } = require('../utils/helpers');
const { projectScope, accessibleProjectIds, isAdmin } = require('../services/accessService');
const { z, str } = require('../validators/common');

exports.schemas = { saved: z.object({ name: str(1, 60, 'Name'), filters: z.record(z.string().max(200)).refine((f) => Object.keys(f).length <= 15, 'Too many filter fields') }) };

exports.search = asyncHandler(async (req, res) => {
  const q = String(req.query.q || '').trim();
  if (q.length < 2) return ok(res, { projects: [], issues: [], users: [], releases: [] });
  const r = new RegExp(escapeRegex(q), 'i');
  const projectFilter = projectScope(req.user);
  const ids = isAdmin(req.user) ? null : await accessibleProjectIds(req.user);
  const scoped = ids ? { project: { $in: ids } } : {};
  const [projects, issues, users, releases] = await Promise.all([
    Project.find({ ...projectFilter, $or: [{ name: r }, { projectKey: r }] }).limit(5).select('name projectKey status'),
    Issue.find({ organization: req.user.organization, ...scoped, $or: [{ title: r }, { issueKey: r }] }).limit(8).select('issueKey title status priority'),
    User.find({ organization: req.user.organization, isActive: true, $or: [{ name: r }, { email: r }] }).limit(5).select('name email role avatar'),
    Release.find({ organization: req.user.organization, ...scoped, $or: [{ version: r }, { name: r }] }).limit(5).populate('project', 'projectKey').select('version name status project'),
  ]);
  return ok(res, { projects, issues, users, releases });
});

exports.listSaved = asyncHandler(async (req, res) => {
  const items = await SavedFilter.find({ user: req.user._id, scope: 'issues' }).sort({ name: 1 });
  return ok(res, { items: items.map((f) => ({ id: f._id, name: f.name, filters: Object.fromEntries(f.filters) })) });
});
exports.createSaved = asyncHandler(async (req, res) => {
  const f = await SavedFilter.create({ user: req.user._id, organization: req.user.organization, name: req.body.name, filters: req.body.filters });
  return created(res, { filter: { id: f._id, name: f.name, filters: Object.fromEntries(f.filters) } }, 'Filter saved');
});
exports.removeSaved = asyncHandler(async (req, res) => {
  const f = await SavedFilter.findOneAndDelete({ _id: req.params.id, user: req.user._id });
  if (!f) throw ApiError.notFound('Saved filter not found');
  return ok(res, null, 'Filter deleted');
});
