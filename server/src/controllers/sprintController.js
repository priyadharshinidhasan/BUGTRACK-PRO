const { Sprint, Issue, User } = require('../models');
const { DONE_STATUSES } = require('../config/constants');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { ok, created } = require('../utils/response');
const { assertProjectAccess, accessibleProjectIds, isAdmin, isProjectMember } = require('../services/accessService');
const activity = require('../services/activityService');
const { notify } = require('../services/notificationService');
const A = require('../services/analyticsService');
const { setContainer } = require('./issueController');
const { z, objectId, str } = require('../validators/common');

exports.schemas = {
  create: z.object({ name: str(2, 80, 'Sprint name'), goal: z.string().trim().max(500).optional(), project: objectId, startDate: z.coerce.date(), endDate: z.coerce.date(), members: z.array(objectId).max(50).optional() })
    .refine((d) => d.endDate > d.startDate, { message: 'End date must be after the start date', path: ['endDate'] }),
  update: z.object({ name: str(2, 80, 'Sprint name').optional(), goal: z.string().trim().max(500).optional(), startDate: z.coerce.date().optional(), endDate: z.coerce.date().optional(), members: z.array(objectId).max(50).optional() }),
  issues: z.object({ add: z.array(objectId).max(100).optional(), remove: z.array(objectId).max(100).optional() }),
  complete: z.object({ incomplete: z.enum(['backlog']).or(objectId).default('backlog') }),
};

async function stats(sprint) {
  const issues = await Issue.find({ sprint: sprint._id }).populate('assignee', 'name avatar').select('issueKey title status priority assignee dueDate estimatedEffort type');
  const total = issues.length;
  const completed = issues.filter((i) => DONE_STATUSES.includes(i.status)).length;
  const effortTotal = issues.reduce((s, i) => s + (i.estimatedEffort || 0), 0);
  const effortRemaining = issues.filter((i) => !DONE_STATUSES.includes(i.status)).reduce((s, i) => s + (i.estimatedEffort || 0), 0);
  const byAssignee = new Map();
  issues.forEach((i) => { const k = i.assignee ? String(i.assignee._id) : 'none'; const e = byAssignee.get(k) || { user: i.assignee || null, total: 0, done: 0 }; e.total += 1; if (DONE_STATUSES.includes(i.status)) e.done += 1; byAssignee.set(k, e); });
  return { issues, summary: { total, completed, remaining: total - completed, percent: total ? Math.round((completed / total) * 100) : 0, effortTotal, effortRemaining }, teamWorkload: [...byAssignee.values()] };
}

exports.list = asyncHandler(async (req, res) => {
  const filter = { organization: req.user.organization };
  if (!isAdmin(req.user)) filter.project = { $in: await accessibleProjectIds(req.user) };
  if (req.query.project) { await assertProjectAccess(req.user, req.query.project); filter.project = req.query.project; }
  if (req.query.status) filter.status = { $in: String(req.query.status).split(',') };
  const sprints = await Sprint.find(filter).sort({ startDate: -1 }).populate('project', 'name projectKey').populate('members', 'name avatar');
  const counts = await Issue.aggregate([{ $match: { sprint: { $in: sprints.map((s) => s._id) } } }, { $group: { _id: '$sprint', total: { $sum: 1 }, done: { $sum: { $cond: [{ $in: ['$status', DONE_STATUSES] }, 1, 0] } } } }]);
  const map = new Map(counts.map((c) => [String(c._id), c]));
  return ok(res, { items: sprints.map((s) => { const c = map.get(String(s._id)) || { total: 0, done: 0 }; return { ...s.toObject(), total: c.total, completed: c.done, percent: c.total ? Math.round((c.done / c.total) * 100) : 0 }; }) });
});

async function loadSprint(user, id) {
  const sprint = await Sprint.findOne({ _id: id, organization: user.organization });
  if (!sprint) throw ApiError.notFound('Sprint not found');
  const project = await assertProjectAccess(user, sprint.project);
  return { sprint, project };
}

exports.create = asyncHandler(async (req, res) => {
  const project = await assertProjectAccess(req.user, req.body.project);
  if (['Completed', 'Archived'].includes(project.status)) throw ApiError.conflict('Sprints cannot be created in a completed or archived project');
  const members = req.body.members || [];
  if (members.some((m) => !isProjectMember(project, m))) throw ApiError.badRequest('Sprint members must belong to the project');
  const sprint = await Sprint.create({ ...req.body, organization: req.user.organization, createdBy: req.user._id });
  await activity.log({ actor: req.user, action: 'sprint.created', entityType: 'Sprint', entityId: sprint._id, project: project._id, organization: req.user.organization, summary: `Created sprint ${sprint.name}` });
  return created(res, { sprint }, 'Sprint created');
});

exports.get = asyncHandler(async (req, res) => {
  const { sprint } = await loadSprint(req.user, req.params.id);
  await sprint.populate([{ path: 'project', select: 'name projectKey' }, { path: 'members', select: 'name avatar role' }]);
  const s = await stats(sprint);
  const burndown = await A.burndown(sprint, s.issues);
  return ok(res, { sprint, ...s, burndown });
});

exports.update = asyncHandler(async (req, res) => {
  const { sprint, project } = await loadSprint(req.user, req.params.id);
  if (sprint.status === 'Completed') throw ApiError.conflict('Completed sprints cannot be edited');
  if (req.body.members && req.body.members.some((m) => !isProjectMember(project, m))) throw ApiError.badRequest('Sprint members must belong to the project');
  Object.assign(sprint, req.body);
  await sprint.save();
  await activity.log({ actor: req.user, action: 'sprint.updated', entityType: 'Sprint', entityId: sprint._id, project: project._id, organization: req.user.organization, summary: `Updated sprint ${sprint.name}` });
  return ok(res, { sprint }, 'Sprint updated');
});

exports.start = asyncHandler(async (req, res) => {
  const { sprint, project } = await loadSprint(req.user, req.params.id);
  if (sprint.status !== 'Planned') throw ApiError.conflict(`Only planned sprints can be started (this one is ${sprint.status.toLowerCase()})`);
  if (await Sprint.exists({ project: project._id, status: 'Active' })) throw ApiError.conflict('This project already has an active sprint. Complete it first.');
  const scope = await Issue.countDocuments({ sprint: sprint._id });
  if (!scope) throw ApiError.badRequest('Add at least one issue before starting the sprint');
  sprint.status = 'Active'; sprint.startedAt = new Date(); sprint.scopeAtStart = scope;
  await sprint.save();
  await activity.log({ actor: req.user, action: 'sprint.started', entityType: 'Sprint', entityId: sprint._id, project: project._id, organization: req.user.organization, summary: `Started sprint ${sprint.name} with ${scope} issue(s)` });
  await notify([...sprint.members, ...project.members], { actor: req.user, type: 'sprint_update', message: `Sprint "${sprint.name}" has started`, entityType: 'Sprint', entityId: sprint._id, project: project._id });
  return ok(res, { sprint }, 'Sprint started');
});

exports.complete = asyncHandler(async (req, res) => {
  const { sprint, project } = await loadSprint(req.user, req.params.id);
  if (sprint.status !== 'Active') throw ApiError.conflict('Only active sprints can be completed');
  const issues = await Issue.find({ sprint: sprint._id }).select('status');
  const incomplete = issues.filter((i) => !DONE_STATUSES.includes(i.status));
  let target = null;
  if (req.body.incomplete !== 'backlog') {
    target = await Sprint.findOne({ _id: req.body.incomplete, project: project._id, organization: req.user.organization, status: { $ne: 'Completed' } });
    if (!target || String(target._id) === String(sprint._id)) throw ApiError.badRequest('Choose a different planned or active sprint in this project');
  }
  if (incomplete.length) await Issue.updateMany({ _id: { $in: incomplete.map((i) => i._id) } }, { $set: { sprint: target ? target._id : null } });
  sprint.status = 'Completed'; sprint.completedAt = new Date();
  sprint.summary = { total: issues.length, completed: issues.length - incomplete.length, incomplete: incomplete.length };
  await sprint.save();
  await activity.log({ actor: req.user, action: 'sprint.completed', entityType: 'Sprint', entityId: sprint._id, project: project._id, organization: req.user.organization, changes: sprint.summary, summary: `Completed sprint ${sprint.name} (${sprint.summary.completed}/${sprint.summary.total} done)` });
  await notify([...sprint.members, ...project.members], { actor: req.user, type: 'sprint_update', message: `Sprint "${sprint.name}" was completed (${sprint.summary.completed}/${sprint.summary.total} done)`, entityType: 'Sprint', entityId: sprint._id, project: project._id });
  return ok(res, { sprint }, 'Sprint completed');
});

exports.modifyIssues = asyncHandler(async (req, res) => {
  const { sprint, project } = await loadSprint(req.user, req.params.id);
  if (sprint.status === 'Completed') throw ApiError.conflict('Completed sprints cannot be changed');
  const added = []; const removed = []; const failed = [];
  for (const id of req.body.add || []) {
    try {
      const issue = await Issue.findOne({ _id: id, organization: req.user.organization, project: project._id });
      if (!issue) throw ApiError.badRequest('Issue not found in this project');
      await setContainer(req.user, issue, 'sprint', sprint._id);
      added.push(id);
    } catch (e) { failed.push({ id, message: e.message }); }
  }
  if (req.body.remove && req.body.remove.length) {
    const r = await Issue.updateMany({ _id: { $in: req.body.remove }, sprint: sprint._id }, { $set: { sprint: null } });
    removed.push(...req.body.remove.slice(0, r.modifiedCount));
  }
  await activity.log({ actor: req.user, action: 'sprint.issues_changed', entityType: 'Sprint', entityId: sprint._id, project: project._id, organization: req.user.organization, changes: { added: added.length, removed: removed.length }, summary: `Sprint ${sprint.name}: +${added.length} / -${removed.length} issues` });
  return ok(res, { added, removed, failed }, 'Sprint backlog updated');
});

exports._User = User;
