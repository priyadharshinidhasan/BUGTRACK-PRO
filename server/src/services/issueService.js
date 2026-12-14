const { Issue, Project, User, Comment } = require('../models');
const { ROLES, DONE_STATUSES, REASON_REQUIRED } = require('../config/constants');
const ApiError = require('../utils/ApiError');
const { assertProjectAccess, isProjectMember, isAdmin } = require('./accessService');
const { nextIssueKey } = require('./issueIdService');
const { policyFor, computeDeadlines } = require('./slaService');
const { notify } = require('./notificationService');
const activity = require('./activityService');
const { canTransition } = require('./permissionHelpers');

const TRACKED = ['title', 'description', 'type', 'priority', 'category', 'labels', 'assignee', 'dueDate', 'estimatedEffort', 'actualEffort', 'environment', 'reproductionSteps', 'expectedResult', 'actualResult', 'parent'];
const PLAIN_FIELDS = ['title', 'description', 'type', 'category', 'labels', 'dueDate', 'estimatedEffort', 'actualEffort', 'environment', 'reproductionSteps', 'expectedResult', 'actualResult', 'parent'];
const DEV_EDITABLE = ['actualEffort', 'labels'];

async function assertAssignable(project, assigneeId, organization) {
  if (!assigneeId) return null;
  const assignee = await User.findOne({ _id: assigneeId, organization, isActive: true });
  if (!assignee) throw ApiError.badRequest('Assignee not found or inactive');
  if (!isProjectMember(project, assignee._id)) throw ApiError.badRequest('Assignee must be a member of the project');
  return assignee;
}

async function assertParent(parentId, project) {
  if (!parentId) return;
  const parent = await Issue.findOne({ _id: parentId, project: project._id }).select('_id');
  if (!parent) throw ApiError.badRequest('Parent issue must belong to the same project');
}

// Loads an issue the user is allowed to see (404 otherwise).
async function loadIssue(user, id, populate = false) {
  let q = Issue.findOne({ _id: id, organization: user.organization });
  if (populate) {
    q = q.populate('project', 'name projectKey status owner members').populate('reporter assignee watchers', 'name email avatar role')
      .populate('sprint', 'name status').populate('release', 'version status').populate('parent', 'issueKey title status')
      .populate('links.issue', 'issueKey title status priority');
  }
  const issue = await q;
  if (!issue) throw ApiError.notFound('Issue not found');
  const project = populate ? issue.project : await Project.findOne({ _id: issue.project });
  if (!isAdmin(user) && !isProjectMember(project, user._id)) throw ApiError.notFound('Issue not found');
  return issue;
}

async function createIssue(user, data) {
  const project = await assertProjectAccess(user, data.project);
  if (['Completed', 'Archived'].includes(project.status)) throw ApiError.conflict(`Issues cannot be created in a ${project.status.toLowerCase()} project`);
  await assertAssignable(project, data.assignee, user.organization);
  await assertParent(data.parent, project);

  const issueKey = await nextIssueKey(user.organization);
  const now = new Date();
  const policy = await policyFor(user.organization, data.priority || 'Medium');
  const issue = await Issue.create({
    ...data, issueKey, organization: user.organization, reporter: user._id, createdAt: now,
    watchers: [...new Set([String(user._id), data.assignee && String(data.assignee)].filter(Boolean))],
    ...computeDeadlines(policy, now),
  });

  await activity.log({ actor: user, action: 'issue.created', entityType: 'Issue', entityId: issue._id, project: project._id, organization: user.organization, summary: `Created ${issueKey}: ${issue.title}` });
  if (issue.assignee) {
    await notify([issue.assignee], { actor: user, type: 'assignment', message: `${user.name} assigned ${issueKey} to you`, entityType: 'Issue', entityId: issue._id, project: project._id });
  }
  if (issue.priority === 'Critical') {
    await notify([project.owner, ...(isAdmin(user) ? [] : [])], { actor: user, type: 'critical_issue', message: `Critical issue ${issueKey} reported: ${issue.title}`, entityType: 'Issue', entityId: issue._id, project: project._id });
  }
  return issue;
}

async function updateIssue(user, issue, patch) {
  const project = await Project.findById(issue.project);
  const isManager = user.role === ROLES.ADMIN || user.role === ROLES.PM;
  const isAssignee = issue.assignee && String(issue.assignee) === String(user._id);
  const isReporter = String(issue.reporter) === String(user._id);

  let allowed;
  if (isManager) allowed = Object.keys(patch);
  else if (user.role === ROLES.DEV && isAssignee) allowed = Object.keys(patch).filter((k) => DEV_EDITABLE.includes(k));
  else if (user.role === ROLES.QA && isReporter) allowed = Object.keys(patch).filter((k) => k !== 'assignee');
  else throw ApiError.forbidden('You cannot edit this issue');
  const denied = Object.keys(patch).filter((k) => !allowed.includes(k));
  if (denied.length) throw ApiError.forbidden(`You are not allowed to change: ${denied.join(', ')}`);

  const before = issue.toObject();
  const priorAssignee = issue.assignee && String(issue.assignee);
  const priorPriority = issue.priority;

  PLAIN_FIELDS.forEach((f) => { if (patch[f] !== undefined) issue[f] = patch[f]; });
  if (patch.parent !== undefined) await assertParent(patch.parent, project);
  if (patch.assignee !== undefined) {
    await assertAssignable(project, patch.assignee, user.organization);
    issue.assignee = patch.assignee;
    if (patch.assignee && !issue.watchers.some((w) => String(w) === String(patch.assignee))) issue.watchers.push(patch.assignee);
  }
  if (patch.priority !== undefined && patch.priority !== issue.priority) {
    issue.priority = patch.priority;
    const policy = await policyFor(user.organization, patch.priority);
    Object.assign(issue, computeDeadlines(policy, issue.createdAt));
    issue.notified = {};
  }
  if (String(issue.parent) === String(issue._id)) throw ApiError.badRequest('An issue cannot be its own parent');
  await issue.save();

  const changes = require('./activityService').diff(before, issue.toObject(), TRACKED);
  if (!Object.keys(changes).length) return issue;
  const recipients = issue.watchers;

  if (changes.priority) {
    await activity.log({ actor: user, action: 'issue.priority_changed', entityType: 'Issue', entityId: issue._id, project: issue.project, organization: user.organization, changes: { priority: changes.priority }, summary: `${issue.issueKey} priority ${priorPriority} → ${issue.priority}` });
    await notify(recipients, { actor: user, type: 'priority_change', message: `${issue.issueKey} priority changed to ${issue.priority}`, entityType: 'Issue', entityId: issue._id, project: issue.project });
    if (issue.priority === 'Critical') await notify([project.owner, issue.assignee], { actor: user, type: 'critical_issue', message: `${issue.issueKey} was escalated to Critical`, entityType: 'Issue', entityId: issue._id, project: issue.project });
  }
  if (changes.assignee) {
    await activity.log({ actor: user, action: 'issue.assigned', entityType: 'Issue', entityId: issue._id, project: issue.project, organization: user.organization, changes: { assignee: changes.assignee }, summary: `${issue.issueKey} ${issue.assignee ? 'assigned' : 'unassigned'}` });
    if (issue.assignee) await notify([issue.assignee], { actor: user, type: priorAssignee ? 'reassignment' : 'assignment', message: `${user.name} ${priorAssignee ? 'reassigned' : 'assigned'} ${issue.issueKey} to you`, entityType: 'Issue', entityId: issue._id, project: issue.project });
    if (priorAssignee && priorAssignee !== String(issue.assignee)) await notify([priorAssignee], { actor: user, type: 'reassignment', message: `${issue.issueKey} was reassigned away from you`, entityType: 'Issue', entityId: issue._id, project: issue.project });
  }
  const other = { ...changes }; delete other.priority; delete other.assignee;
  if (Object.keys(other).length) {
    await activity.log({ actor: user, action: 'issue.updated', entityType: 'Issue', entityId: issue._id, project: issue.project, organization: user.organization, changes: other, summary: `Updated ${issue.issueKey} (${Object.keys(other).join(', ')})` });
  }
  return issue;
}

async function changeStatus(user, issue, to, reason) {
  const from = issue.status;
  if (from === to) return issue;
  if (!canTransition(user.role, from, to)) {
    throw ApiError.badRequest(`Moving an issue from "${from}" to "${to}" is not allowed for your role or the workflow`);
  }
  if (user.role === ROLES.DEV && String(issue.assignee) !== String(user._id)) throw ApiError.forbidden('Developers can only change the status of issues assigned to them');
  if (REASON_REQUIRED(from, to) && !(reason && reason.trim().length >= 3)) throw ApiError.badRequest('Please explain why this issue is being reopened or sent back');

  const now = new Date();
  issue.status = to;
  if (!issue.firstResponseAt && String(issue.reporter) !== String(user._id)) issue.firstResponseAt = now;
  if (DONE_STATUSES.includes(to)) { if (!issue.resolvedAt) issue.resolvedAt = now; }
  else if (DONE_STATUSES.includes(from)) { issue.resolvedAt = undefined; issue.reopenCount += 1; issue.notified = {}; }
  await issue.save();

  if (reason && reason.trim()) await Comment.create({ issue: issue._id, author: user._id, content: `Status changed from ${from} to ${to}: ${reason.trim()}` });
  await activity.log({ actor: user, action: 'issue.status_changed', entityType: 'Issue', entityId: issue._id, project: issue.project, organization: user.organization, changes: { status: { from, to } }, summary: `${issue.issueKey} moved ${from} → ${to}` });
  await notify(issue.watchers, { actor: user, type: 'status_change', message: `${issue.issueKey} moved to ${to}`, entityType: 'Issue', entityId: issue._id, project: issue.project });
  return issue;
}

async function assignIssue(user, issue, assigneeId) {
  return updateIssue(user, issue, { assignee: assigneeId });
}

function buildFilter(user, q, projectIds) {
  const f = { organization: user.organization };
  const list = (v) => v.split(',').map((x) => x.trim()).filter(Boolean);
  if (projectIds) f.project = { $in: projectIds };
  if (q.project) { const ids = list(q.project); f.project = projectIds ? { $in: ids.filter((id) => projectIds.some((p) => String(p) === id)) } : { $in: ids }; }
  if (q.status) f.status = { $in: list(q.status) };
  if (q.priority) f.priority = { $in: list(q.priority) };
  if (q.type) f.type = { $in: list(q.type) };
  if (q.assignee) f.assignee = q.assignee === 'me' ? user._id : q.assignee === 'unassigned' ? null : q.assignee;
  if (q.reporter) f.reporter = q.reporter === 'me' ? user._id : q.reporter;
  if (q.sprint) f.sprint = q.sprint === 'none' ? null : q.sprint;
  if (q.release) f.release = q.release === 'none' ? null : q.release;
  if (q.backlog === 'true') f.sprint = null;
  if (q.label) f.labels = q.label;
  if (q.dueFrom || q.dueTo) {
    f.dueDate = {};
    if (q.dueFrom) f.dueDate.$gte = new Date(q.dueFrom);
    if (q.dueTo) f.dueDate.$lte = new Date(q.dueTo);
  }
  if (q.overdue === 'true') { f.dueDate = { ...(f.dueDate || {}), $lt: new Date() }; f.status = { $nin: DONE_STATUSES }; }
  return f;
}

// Lightweight token-overlap similarity used for duplicate suggestions (suggestions only).
const STOP = new Set(['the', 'a', 'an', 'and', 'or', 'is', 'in', 'on', 'to', 'of', 'for', 'when', 'with', 'not', 'it', 'this', 'that', 'be', 'are', 'was', 'bug', 'error', 'issue']);
const stem = (t) => (t.length > 5 ? t.replace(/(ing|ed|es|s)$/, '') : t);
const tokens = (s = '') => new Set(String(s).toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter((t) => t.length > 2 && !STOP.has(t)).map(stem));
function similarity(a, b) {
  if (!a.size || !b.size) return 0;
  let inter = 0; a.forEach((t) => { if (b.has(t)) inter += 1; });
  return inter / (a.size + b.size - inter);
}

function suggestPriority({ type, severity, affectedUsers = 0, businessImpact, securityImpact, blocksRelease } = {}) {
  let score = 0; const reasons = [];
  const sev = { blocker: 4, major: 3, minor: 1, cosmetic: 0 }[severity];
  if (sev !== undefined) { score += sev; reasons.push(`Severity "${severity}" adds ${sev}`); }
  if (affectedUsers >= 1000) { score += 3; reasons.push('1000+ users affected adds 3'); } else if (affectedUsers >= 100) { score += 2; reasons.push('100+ users affected adds 2'); } else if (affectedUsers >= 10) { score += 1; reasons.push('10+ users affected adds 1'); }
  const biz = { high: 3, medium: 1, low: 0 }[businessImpact];
  if (biz !== undefined) { score += biz; if (biz) reasons.push(`${businessImpact} business impact adds ${biz}`); }
  if (securityImpact || type === 'Security') { score += 3; reasons.push('Security implications add 3'); }
  if (blocksRelease) { score += 2; reasons.push('Blocks a release adds 2'); }
  const suggested = score >= 8 ? 'Critical' : score >= 5 ? 'High' : score >= 2 ? 'Medium' : 'Low';
  return { suggested, score, reasons, note: 'Rule-based recommendation. Review before applying; it is not a confirmed priority.' };
}

module.exports = { createIssue, updateIssue, changeStatus, assignIssue, loadIssue, buildFilter, similarity, tokens, suggestPriority, assertAssignable };
