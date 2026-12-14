const { SLAPolicy, Issue, User, Project } = require('../models');
const { DEFAULT_SLA, ROLES, DONE_STATUSES } = require('../config/constants');
const { notify } = require('./notificationService');

const UNIT_MS = { minutes: 60 * 1000, hours: 3600 * 1000, days: 24 * 3600 * 1000 };
// Calendar time: deadlines are createdAt + target (UTC timestamps). Business hours are NOT modelled.
const toMs = (value, unit) => value * (UNIT_MS[unit] || UNIT_MS.hours);

async function ensureDefaultPolicies(organizationId) {
  const count = await SLAPolicy.countDocuments({ organization: organizationId });
  if (count > 0) return;
  await SLAPolicy.insertMany(DEFAULT_SLA.map((d) => ({ ...d, name: `${d.priority} priority SLA`, organization: organizationId })));
}

async function policyFor(organizationId, priority) {
  return SLAPolicy.findOne({ organization: organizationId, priority, isActive: true });
}

function computeDeadlines(policy, startAt) {
  if (!policy) return { slaPolicy: null, responseDeadline: undefined, resolutionDeadline: undefined };
  const start = new Date(startAt).getTime();
  return {
    slaPolicy: policy._id,
    responseDeadline: new Date(start + toMs(policy.responseTarget, policy.responseUnit)),
    resolutionDeadline: new Date(start + toMs(policy.resolutionTarget, policy.resolutionUnit)),
  };
}

// Evaluates SLA state purely from persisted timestamps.
function evaluate(issue, now = new Date()) {
  const n = now.getTime();
  const out = { response: 'none', resolution: 'none' };
  if (issue.responseDeadline) {
    if (issue.firstResponseAt) out.response = issue.firstResponseAt <= issue.responseDeadline ? 'met' : 'breached';
    else out.response = n > issue.responseDeadline.getTime() ? 'breached' : 'pending';
  }
  if (issue.resolutionDeadline) {
    if (issue.resolvedAt) out.resolution = issue.resolvedAt <= issue.resolutionDeadline ? 'met' : 'breached';
    else if (n > issue.resolutionDeadline.getTime()) out.resolution = 'breached';
    else {
      const total = issue.resolutionDeadline.getTime() - new Date(issue.createdAt).getTime();
      out.resolution = issue.resolutionDeadline.getTime() - n < total * 0.2 ? 'at_risk' : 'pending';
    }
  }
  out.breached = out.response === 'breached' || out.resolution === 'breached';
  return out;
}

// Background scan: SLA breaches and deadline reminders. Idempotent via the `notified` flags.
async function scan(now = new Date()) {
  const open = { status: { $nin: DONE_STATUSES } };
  let created = 0;
  const recipientsFor = async (issue) => {
    const project = await Project.findById(issue.project).select('owner');
    return [issue.assignee, issue.reporter, project && project.owner];
  };

  const responseBreaches = await Issue.find({ ...open, firstResponseAt: null, responseDeadline: { $lt: now }, 'notified.responseBreach': { $ne: true } }).limit(200);
  for (const issue of responseBreaches) {
    await Issue.updateOne({ _id: issue._id }, { $set: { 'notified.responseBreach': true } });
    const n = await notify(await recipientsFor(issue), { type: 'sla_breach', message: `${issue.issueKey} breached its first-response SLA`, entityType: 'Issue', entityId: issue._id, project: issue.project });
    created += n.length;
  }
  const resolutionBreaches = await Issue.find({ ...open, resolutionDeadline: { $lt: now }, 'notified.resolutionBreach': { $ne: true } }).limit(200);
  for (const issue of resolutionBreaches) {
    await Issue.updateOne({ _id: issue._id }, { $set: { 'notified.resolutionBreach': true } });
    const n = await notify(await recipientsFor(issue), { type: 'sla_breach', message: `${issue.issueKey} breached its resolution SLA`, entityType: 'Issue', entityId: issue._id, project: issue.project });
    created += n.length;
  }
  const soon = new Date(now.getTime() + 24 * 3600 * 1000);
  const dueSoon = await Issue.find({ ...open, dueDate: { $gte: now, $lte: soon }, 'notified.dueSoon': { $ne: true } }).limit(200);
  for (const issue of dueSoon) {
    await Issue.updateOne({ _id: issue._id }, { $set: { 'notified.dueSoon': true } });
    const n = await notify([issue.assignee], { type: 'deadline_upcoming', message: `${issue.issueKey} is due within 24 hours`, entityType: 'Issue', entityId: issue._id, project: issue.project });
    created += n.length;
  }
  const overdue = await Issue.find({ ...open, dueDate: { $lt: now }, 'notified.overdue': { $ne: true } }).limit(200);
  for (const issue of overdue) {
    await Issue.updateOne({ _id: issue._id }, { $set: { 'notified.overdue': true } });
    const n = await notify(await recipientsFor(issue), { type: 'deadline_overdue', message: `${issue.issueKey} is overdue`, entityType: 'Issue', entityId: issue._id, project: issue.project });
    created += n.length;
  }
  return { created };
}

let timer;
function startScanner(intervalMs = 5 * 60 * 1000) {
  if (timer) return;
  timer = setInterval(() => scan().catch((e) => console.error('[sla-scan]', e.message)), intervalMs);
  timer.unref();
}
function stopScanner() { clearInterval(timer); timer = undefined; }

module.exports = { ensureDefaultPolicies, policyFor, computeDeadlines, evaluate, scan, startScanner, stopScanner, toMs, ROLES, User };
