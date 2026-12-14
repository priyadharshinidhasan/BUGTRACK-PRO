const { Project, Issue, User, Comment, Sprint, Release, Discussion } = require('../models');
const { DONE_STATUSES, ROLES } = require('../config/constants');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { ok, created } = require('../utils/response');
const { parsePagination, paginationMeta } = require('../utils/pagination');
const { escapeRegex, csvList } = require('../utils/helpers');
const { projectScope, assertProjectAccess } = require('../services/accessService');
const activity = require('../services/activityService');
const { notify } = require('../services/notificationService');

async function withStats(projects) {
  if (!projects.length) return [];
  const rows = await Issue.aggregate([
    { $match: { project: { $in: projects.map((p) => p._id) } } },
    { $group: { _id: '$project', total: { $sum: 1 }, done: { $sum: { $cond: [{ $in: ['$status', DONE_STATUSES] }, 1, 0] } }, critical: { $sum: { $cond: [{ $and: [{ $eq: ['$priority', 'Critical'] }, { $not: [{ $in: ['$status', DONE_STATUSES] }] }] }, 1, 0] } } } },
  ]);
  const map = new Map(rows.map((r) => [String(r._id), r]));
  return projects.map((p) => {
    const s = map.get(String(p._id)) || { total: 0, done: 0, critical: 0 };
    const obj = p.toObject ? p.toObject() : p;
    // Progress is derived from real issue states instead of being stored.
    return { ...obj, stats: { totalIssues: s.total, completedIssues: s.done, openIssues: s.total - s.done, criticalOpen: s.critical }, progress: s.total ? Math.round((s.done / s.total) * 100) : 0 };
  });
}
exports.withStats = withStats;

const populate = (q) => q.populate('owner', 'name email avatar role').populate('members', 'name email avatar role isActive');

async function assertManagerOwner(user, ownerId) {
  const owner = await User.findOne({ _id: ownerId, organization: user.organization, isActive: true });
  if (!owner || ![ROLES.PM, ROLES.ADMIN].includes(owner.role)) throw ApiError.badRequest('Project owner must be an active Project Manager or Admin');
  return owner;
}

exports.list = asyncHandler(async (req, res) => {
  const q = req.validatedQuery;
  const filter = projectScope(req.user);
  if (q.status) filter.status = { $in: csvList(q.status) };
  if (q.q) { const r = new RegExp(escapeRegex(q.q), 'i'); filter.$and = [{ $or: [{ name: r }, { projectKey: r }, { description: r }] }]; }
  const sort = q.sort ? { [q.sort.replace('-', '')]: q.sort.startsWith('-') ? -1 : 1 } : { updatedAt: -1 };
  const pg = parsePagination(q, { defaultLimit: 12, maxLimit: 100 });
  const [items, total] = await Promise.all([populate(Project.find(filter).sort(sort).skip(pg.skip).limit(pg.limit)), Project.countDocuments(filter)]);
  return ok(res, { items: await withStats(items), pagination: paginationMeta(pg, total) });
});

exports.create = asyncHandler(async (req, res) => {
  const owner = req.body.owner ? await assertManagerOwner(req.user, req.body.owner) : req.user;
  const memberIds = [...new Set([String(owner._id), ...(req.body.members || [])])];
  const found = await User.countDocuments({ _id: { $in: memberIds }, organization: req.user.organization, isActive: true });
  if (found !== memberIds.length) throw ApiError.badRequest('One or more members were not found or are inactive');
  const project = await Project.create({ ...req.body, owner: owner._id, members: memberIds, organization: req.user.organization });
  await activity.log({ actor: req.user, action: 'project.created', entityType: 'Project', entityId: project._id, project: project._id, organization: req.user.organization, summary: `Created project ${project.name} (${project.projectKey})` });
  return created(res, { project: (await withStats([await populate(Project.findById(project._id))]))[0] }, 'Project created');
});

exports.get = asyncHandler(async (req, res) => {
  await assertProjectAccess(req.user, req.params.id);
  const project = await populate(Project.findById(req.params.id));
  return ok(res, { project: (await withStats([project]))[0] });
});

exports.update = asyncHandler(async (req, res) => {
  const project = await assertProjectAccess(req.user, req.params.id);
  if (project.status === 'Archived' && req.body.status === undefined) throw ApiError.conflict('Archived projects are read-only. Restore the project first.');
  const before = project.toObject();
  const { owner, members, ...rest } = req.body;
  if (owner) { await assertManagerOwner(req.user, owner); project.owner = owner; if (!project.members.some((m) => String(m) === owner)) project.members.push(owner); }
  Object.assign(project, rest);
  if (rest.status === 'Archived') project.archivedAt = new Date(); else if (rest.status) project.archivedAt = undefined;
  await project.save();
  const changes = activity.diff(before, project.toObject(), ['name', 'description', 'status', 'priority', 'startDate', 'endDate', 'owner']);
  if (Object.keys(changes).length) {
    const action = changes.status && project.status === 'Archived' ? 'project.archived' : 'project.updated';
    await activity.log({ actor: req.user, action, entityType: 'Project', entityId: project._id, project: project._id, organization: req.user.organization, changes, summary: `Updated project ${project.name}` });
  }
  return ok(res, { project: (await withStats([await populate(Project.findById(project._id))]))[0] }, 'Project updated');
});

exports.remove = asyncHandler(async (req, res) => {
  const project = await assertProjectAccess(req.user, req.params.id);
  if (project.status !== 'Archived') throw ApiError.conflict('Archive the project before deleting it');
  if (req.body.confirmKey !== project.projectKey) throw ApiError.badRequest('Type the project key to confirm deletion');
  const issueIds = (await Issue.find({ project: project._id }).select('_id').lean()).map((i) => i._id);
  await Comment.deleteMany({ issue: { $in: issueIds } });
  await Issue.deleteMany({ project: project._id });
  await Promise.all([Sprint.deleteMany({ project: project._id }), Release.deleteMany({ project: project._id }), Discussion.deleteMany({ project: project._id })]);
  await project.deleteOne();
  await activity.log({ actor: req.user, action: 'project.deleted', entityType: 'Project', entityId: project._id, organization: req.user.organization, summary: `Deleted project ${project.name} and ${issueIds.length} issue(s)` });
  return ok(res, null, 'Project deleted');
});

exports.members = asyncHandler(async (req, res) => {
  await assertProjectAccess(req.user, req.params.id);
  const project = await populate(Project.findById(req.params.id));
  const ids = project.members.map((m) => m._id);
  const rows = await Issue.aggregate([{ $match: { project: project._id, assignee: { $in: ids } } }, { $group: { _id: '$assignee', open: { $sum: { $cond: [{ $in: ['$status', DONE_STATUSES] }, 0, 1] } }, done: { $sum: { $cond: [{ $in: ['$status', DONE_STATUSES] }, 1, 0] } } } }]);
  const map = new Map(rows.map((r) => [String(r._id), r]));
  return ok(res, { owner: project.owner, members: project.members.map((m) => ({ ...m.toObject(), openIssues: (map.get(String(m._id)) || {}).open || 0, completedIssues: (map.get(String(m._id)) || {}).done || 0 })) });
});

exports.addMembers = asyncHandler(async (req, res) => {
  const project = await assertProjectAccess(req.user, req.params.id);
  const users = await User.find({ _id: { $in: req.body.userIds }, organization: req.user.organization, isActive: true });
  if (users.length !== new Set(req.body.userIds).size) throw ApiError.badRequest('One or more users were not found or are inactive');
  const existing = new Set(project.members.map(String));
  const added = users.filter((u) => !existing.has(String(u._id)));
  project.members.push(...added.map((u) => u._id));
  await project.save();
  if (added.length) {
    await activity.log({ actor: req.user, action: 'project.members_added', entityType: 'Project', entityId: project._id, project: project._id, organization: req.user.organization, changes: { added: added.map((u) => u.name) }, summary: `Added ${added.map((u) => u.name).join(', ')} to ${project.name}` });
    await notify(added.map((u) => u._id), { actor: req.user, type: 'assignment', message: `You were added to project ${project.name}`, entityType: 'Project', entityId: project._id, project: project._id });
  }
  return ok(res, { added: added.length }, added.length ? 'Members added' : 'Everyone selected is already a member');
});

exports.removeMember = asyncHandler(async (req, res) => {
  const project = await assertProjectAccess(req.user, req.params.userId ? req.params.id : req.params.id);
  const { userId } = req.params;
  if (String(project.owner) === userId) throw ApiError.badRequest('The project owner cannot be removed. Assign another owner first.');
  if (!project.members.some((m) => String(m) === userId)) throw ApiError.notFound('Member not found in this project');
  const open = await Issue.countDocuments({ project: project._id, assignee: userId, status: { $nin: DONE_STATUSES } });
  if (open) throw ApiError.conflict(`This member still has ${open} open issue(s). Reassign them before removing the member.`);
  project.members = project.members.filter((m) => String(m) !== userId);
  await project.save();
  await activity.log({ actor: req.user, action: 'project.member_removed', entityType: 'Project', entityId: project._id, project: project._id, organization: req.user.organization, summary: `Removed a member from ${project.name}` });
  return ok(res, null, 'Member removed');
});
