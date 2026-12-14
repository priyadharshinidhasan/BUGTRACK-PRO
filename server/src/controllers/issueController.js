const fs = require('fs');
const path = require('path');
const { Issue, Comment, ActivityLog, Project, Sprint, Release } = require('../models');
const { DONE_STATUSES, ROLES } = require('../config/constants');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { ok, created } = require('../utils/response');
const { parsePagination, paginationMeta } = require('../utils/pagination');
const { escapeRegex, isId } = require('../utils/helpers');
const { accessibleProjectIds, isAdmin } = require('../services/accessService');
const svc = require('../services/issueService');
const { evaluate } = require('../services/slaService');
const { allowedTransitions } = require('../services/permissionHelpers');
const activity = require('../services/activityService');
const { notify } = require('../services/notificationService');
const { uploadRoot } = require('../middleware/upload');

const PRIORITY_RANK = { Critical: 0, High: 1, Medium: 2, Low: 3 };
const listPopulate = (q) => q.populate('assignee reporter', 'name avatar email').populate('project', 'name projectKey').populate('sprint', 'name').populate('release', 'version');

function decorate(issue, user) {
  const o = issue.toObject ? issue.toObject() : issue;
  return { ...o, sla: evaluate(issue), isOverdue: Boolean(o.dueDate && o.dueDate < new Date() && !DONE_STATUSES.includes(o.status)), allowedStatuses: allowedTransitions(user.role, o.status) };
}

exports.list = asyncHandler(async (req, res) => {
  const q = req.validatedQuery;
  const projectIds = isAdmin(req.user) ? null : await accessibleProjectIds(req.user);
  const filter = svc.buildFilter(req.user, q, projectIds);
  if (q.q) { const r = new RegExp(escapeRegex(q.q), 'i'); filter.$or = [{ title: r }, { issueKey: r }, { description: r }]; }
  const pg = parsePagination(q);
  const sortKey = (q.sort || '-createdAt');
  const dir = sortKey.startsWith('-') ? -1 : 1; const key = sortKey.replace('-', '');
  let items; let total;
  if (key === 'priority') {
    // Sort by business rank (Critical first) instead of alphabetically.
    const all = await listPopulate(Issue.find(filter).sort({ createdAt: -1 })).limit(2000);
    all.sort((a, b) => (PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]) * (dir === 1 ? 1 : -1));
    total = all.length; items = all.slice(pg.skip, pg.skip + pg.limit);
  } else {
    [items, total] = await Promise.all([listPopulate(Issue.find(filter).sort({ [key]: dir }).skip(pg.skip).limit(pg.limit)), Issue.countDocuments(filter)]);
  }
  return ok(res, { items: items.map((i) => decorate(i, req.user)), pagination: paginationMeta(pg, total) });
});

exports.create = asyncHandler(async (req, res) => {
  const issue = await svc.createIssue(req.user, req.body);
  const full = await listPopulate(Issue.findById(issue._id));
  return created(res, { issue: decorate(full, req.user) }, `Issue ${issue.issueKey} created`);
});

exports.get = asyncHandler(async (req, res) => {
  const issue = await svc.loadIssue(req.user, req.params.id, true);
  const [comments, children, project] = await Promise.all([
    Comment.find({ issue: issue._id }).sort({ createdAt: 1 }).populate('author mentions', 'name avatar role'),
    Issue.find({ parent: issue._id }).select('issueKey title status priority assignee').populate('assignee', 'name avatar'),
    Project.findById(issue.project._id).populate('members owner', 'name avatar role'),
  ]);
  return ok(res, { issue: decorate(issue, req.user), comments, children, projectMembers: project.members, isWatching: issue.watchers.some((w) => String(w._id) === String(req.user._id)) });
});

exports.update = asyncHandler(async (req, res) => {
  const issue = await svc.loadIssue(req.user, req.params.id);
  await svc.updateIssue(req.user, issue, req.body);
  return ok(res, { issue: decorate(await listPopulate(Issue.findById(issue._id)), req.user) }, 'Issue updated');
});

exports.changeStatus = asyncHandler(async (req, res) => {
  const issue = await svc.loadIssue(req.user, req.params.id);
  await svc.changeStatus(req.user, issue, req.body.status, req.body.reason);
  return ok(res, { issue: decorate(await listPopulate(Issue.findById(issue._id)), req.user) }, `Status changed to ${req.body.status}`);
});

exports.assign = asyncHandler(async (req, res) => {
  const issue = await svc.loadIssue(req.user, req.params.id);
  await svc.assignIssue(req.user, issue, req.body.assignee);
  return ok(res, { issue: decorate(await listPopulate(Issue.findById(issue._id)), req.user) }, req.body.assignee ? 'Issue assigned' : 'Issue unassigned');
});

exports.remove = asyncHandler(async (req, res) => {
  const issue = await svc.loadIssue(req.user, req.params.id);
  const children = await Issue.countDocuments({ parent: issue._id });
  if (children) throw ApiError.conflict(`This issue has ${children} child issue(s). Remove or reassign them first.`);
  if (issue.status === 'Closed' && req.user.role !== ROLES.ADMIN) throw ApiError.forbidden('Only an admin can delete a closed issue');
  await Comment.deleteMany({ issue: issue._id });
  await Issue.updateMany({ 'links.issue': issue._id }, { $pull: { links: { issue: issue._id } } });
  issue.attachments.forEach((a) => fs.unlink(path.join(uploadRoot, a.filename), () => {}));
  await issue.deleteOne();
  await activity.log({ actor: req.user, action: 'issue.deleted', entityType: 'Issue', entityId: issue._id, project: issue.project, organization: req.user.organization, summary: `Deleted ${issue.issueKey}: ${issue.title}` });
  return ok(res, null, 'Issue deleted');
});

exports.bulkUpdate = asyncHandler(async (req, res) => {
  const { ids, patch } = req.body;
  const updated = []; const failed = [];
  for (const id of ids) {
    try {
      const issue = await svc.loadIssue(req.user, id);
      const fields = {};
      if (patch.priority) fields.priority = patch.priority;
      if (patch.assignee !== undefined) fields.assignee = patch.assignee;
      if (patch.addLabels) fields.labels = [...new Set([...issue.labels, ...patch.addLabels])];
      if (Object.keys(fields).length) await svc.updateIssue(req.user, issue, fields);
      if (patch.status) await svc.changeStatus(req.user, issue, patch.status, patch.reason);
      if (patch.sprint !== undefined) await setContainer(req.user, issue, 'sprint', patch.sprint);
      if (patch.release !== undefined) await setContainer(req.user, issue, 'release', patch.release);
      updated.push(id);
    } catch (e) { failed.push({ id, message: e.message }); }
  }
  return ok(res, { updated, failed }, `${updated.length} updated, ${failed.length} failed`);
});

async function setContainer(user, issue, field, targetId) {
  if (targetId) {
    const Model = field === 'sprint' ? Sprint : Release;
    const target = await Model.findOne({ _id: targetId, organization: user.organization, project: issue.project });
    if (!target) throw ApiError.badRequest(`${field} must belong to the same project`);
    if (target.status === 'Completed') throw ApiError.conflict(`Cannot add issues to a completed ${field}`);
  }
  issue[field] = targetId || null;
  await issue.save();
}
exports.setContainer = setContainer;

exports.history = asyncHandler(async (req, res) => {
  const issue = await svc.loadIssue(req.user, req.params.id);
  const items = await ActivityLog.find({ entityType: 'Issue', entityId: issue._id, organization: req.user.organization }).sort({ createdAt: -1 }).limit(200).populate('actor', 'name avatar');
  return ok(res, { items });
});

exports.watch = asyncHandler(async (req, res) => {
  const issue = await svc.loadIssue(req.user, req.params.id);
  const has = issue.watchers.some((w) => String(w) === String(req.user._id));
  if (req.method === 'DELETE') issue.watchers = issue.watchers.filter((w) => String(w) !== String(req.user._id));
  else if (!has) issue.watchers.push(req.user._id);
  await issue.save();
  return ok(res, { isWatching: req.method !== 'DELETE', watchers: issue.watchers.length }, req.method === 'DELETE' ? 'You stopped watching this issue' : 'You are watching this issue');
});

exports.addLink = asyncHandler(async (req, res) => {
  const issue = await svc.loadIssue(req.user, req.params.id);
  const other = await svc.loadIssue(req.user, req.body.issue);
  if (String(other._id) === String(issue._id)) throw ApiError.badRequest('An issue cannot be linked to itself');
  if (!['admin', 'project_manager'].includes(req.user.role) && String(issue.reporter) !== String(req.user._id) && String(issue.assignee) !== String(req.user._id)) throw ApiError.forbidden('You cannot edit links on this issue');
  const inverse = { blocks: 'is_blocked_by', is_blocked_by: 'blocks', relates_to: 'relates_to' }[req.body.type];
  const add = (doc, target, type) => { if (!doc.links.some((l) => String(l.issue) === String(target) && l.type === type)) doc.links.push({ issue: target, type }); };
  add(issue, other._id, req.body.type); add(other, issue._id, inverse);
  await Promise.all([issue.save(), other.save()]);
  await activity.log({ actor: req.user, action: 'issue.linked', entityType: 'Issue', entityId: issue._id, project: issue.project, organization: req.user.organization, summary: `${issue.issueKey} ${req.body.type.replace(/_/g, ' ')} ${other.issueKey}` });
  return ok(res, null, 'Issues linked');
});

exports.removeLink = asyncHandler(async (req, res) => {
  const issue = await svc.loadIssue(req.user, req.params.id);
  await Issue.updateOne({ _id: issue._id }, { $pull: { links: { issue: req.params.otherId } } });
  await Issue.updateOne({ _id: req.params.otherId, organization: req.user.organization }, { $pull: { links: { issue: issue._id } } });
  return ok(res, null, 'Link removed');
});

exports.duplicates = asyncHandler(async (req, res) => {
  const { project, title, description = '' } = req.query;
  if (!project || !isId(project) || !title) throw ApiError.badRequest('project and title are required');
  const projectIds = isAdmin(req.user) ? null : await accessibleProjectIds(req.user);
  if (projectIds && !projectIds.some((p) => String(p) === project)) throw ApiError.notFound('Project not found');
  const candidates = await Issue.find({ organization: req.user.organization, project }).sort({ createdAt: -1 }).limit(500).select('issueKey title description status');
  const target = svc.tokens(`${title} ${description}`);
  const matches = candidates
    .map((c) => ({ issue: { id: c._id, issueKey: c.issueKey, title: c.title, status: c.status }, score: Number(svc.similarity(target, svc.tokens(`${c.title} ${c.description}`)).toFixed(2)) }))
    .filter((m) => m.score >= 0.3).sort((a, b) => b.score - a.score).slice(0, 5);
  return ok(res, { suggestions: matches, note: 'Possible duplicates based on shared words. Please review before deciding.' });
});

exports.suggestPriority = asyncHandler(async (req, res) => ok(res, svc.suggestPriority(req.body)));

// ---- attachments ----
exports.addAttachments = asyncHandler(async (req, res) => {
  const issue = await svc.loadIssue(req.user, req.params.id);
  if (!req.files || !req.files.length) throw ApiError.badRequest('No file received');
  const files = req.files.map((f) => ({ filename: f.filename, originalName: path.basename(f.originalname).slice(0, 150), mimetype: f.mimetype, size: f.size, uploadedBy: req.user._id }));
  issue.attachments.push(...files);
  await issue.save();
  await activity.log({ actor: req.user, action: 'issue.attachment_added', entityType: 'Issue', entityId: issue._id, project: issue.project, organization: req.user.organization, summary: `Attached ${files.length} file(s) to ${issue.issueKey}` });
  return created(res, { attachments: issue.attachments }, 'File uploaded');
});

exports.downloadAttachment = asyncHandler(async (req, res) => {
  const issue = await svc.loadIssue(req.user, req.params.id);
  const att = issue.attachments.id(req.params.attachmentId);
  if (!att) throw ApiError.notFound('Attachment not found');
  const file = path.join(uploadRoot, path.basename(att.filename));
  if (!fs.existsSync(file)) throw ApiError.notFound('File is no longer available');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Type', att.mimetype || 'application/octet-stream');
  const inline = /^image\/|application\/pdf/.test(att.mimetype) && req.query.download !== '1';
  res.setHeader('Content-Disposition', `${inline ? 'inline' : 'attachment'}; filename="${encodeURIComponent(att.originalName)}"`);
  return res.sendFile(file);
});

exports.removeAttachment = asyncHandler(async (req, res) => {
  const issue = await svc.loadIssue(req.user, req.params.id);
  const att = issue.attachments.id(req.params.attachmentId);
  if (!att) throw ApiError.notFound('Attachment not found');
  const owner = String(att.uploadedBy) === String(req.user._id);
  if (!owner && ![ROLES.ADMIN, ROLES.PM].includes(req.user.role)) throw ApiError.forbidden('Only the uploader or a manager can remove this file');
  fs.unlink(path.join(uploadRoot, path.basename(att.filename)), () => {});
  att.deleteOne();
  await issue.save();
  return ok(res, null, 'Attachment removed');
});

exports._notify = notify;
