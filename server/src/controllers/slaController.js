const { SLAPolicy, Issue } = require('../models');
const { DONE_STATUSES, PRIORITIES } = require('../config/constants');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { ok } = require('../utils/response');
const { z, str } = require('../validators/common');
const sla = require('../services/slaService');
const A = require('../services/analyticsService');
const activity = require('../services/activityService');
const { parseRange } = require('../utils/helpers');

const unit = z.enum(['minutes', 'hours', 'days']);
exports.schemas = {
  update: z.object({ name: str(2, 80, 'Name').optional(), responseTarget: z.coerce.number().min(1).max(10000).optional(), responseUnit: unit.optional(), resolutionTarget: z.coerce.number().min(1).max(10000).optional(), resolutionUnit: unit.optional(), isActive: z.boolean().optional() }),
};

exports.policies = asyncHandler(async (req, res) => {
  await sla.ensureDefaultPolicies(req.user.organization);
  const items = await SLAPolicy.find({ organization: req.user.organization }).lean();
  items.sort((a, b) => PRIORITIES.indexOf(a.priority) - PRIORITIES.indexOf(b.priority));
  return ok(res, { items, calendarType: 'calendar', note: 'Deadlines use calendar time (24x7) in UTC timestamps. Business-hours calculation is not implemented.' });
});

exports.updatePolicy = asyncHandler(async (req, res) => {
  const policy = await SLAPolicy.findOne({ _id: req.params.id, organization: req.user.organization });
  if (!policy) throw ApiError.notFound('SLA policy not found');
  const before = policy.toObject();
  Object.assign(policy, req.body);
  await policy.save();
  // Re-apply to issues that are still unresolved so targets stay consistent with the policy.
  let recalculated = 0;
  if (policy.isActive) {
    const open = await Issue.find({ organization: req.user.organization, priority: policy.priority, status: { $nin: DONE_STATUSES } });
    for (const issue of open) {
      Object.assign(issue, sla.computeDeadlines(policy, issue.createdAt));
      issue.notified = {};
      await issue.save();
      recalculated += 1;
    }
  }
  await activity.log({ actor: req.user, action: 'sla.policy_updated', entityType: 'SLAPolicy', entityId: policy._id, organization: req.user.organization, changes: activity.diff(before, policy.toObject(), ['responseTarget', 'responseUnit', 'resolutionTarget', 'resolutionUnit', 'isActive']), summary: `Updated ${policy.priority} SLA policy` });
  return ok(res, { policy, recalculated }, `SLA policy updated. ${recalculated} open issue(s) recalculated.`);
});

exports.overview = asyncHandler(async (req, res) => {
  const range = parseRange(req.query, 30);
  const match = await A.baseMatch(req.user, { project: req.query.project });
  const compliance = await A.slaCompliance(match, range);
  const now = new Date();
  const populate = (q) => q.populate('assignee', 'name avatar').populate('project', 'name projectKey').select('issueKey title priority status createdAt responseDeadline resolutionDeadline firstResponseAt resolvedAt assignee project');
  const open = { ...match, status: { $nin: DONE_STATUSES }, resolutionDeadline: { $ne: null } };
  const [breached, atRisk, byPriority] = await Promise.all([
    populate(Issue.find({ ...match, resolutionDeadline: { $ne: null }, $or: [{ status: { $nin: DONE_STATUSES }, $or: [{ resolutionDeadline: { $lt: now } }, { firstResponseAt: null, responseDeadline: { $lt: now } }] }, { $expr: { $and: [{ $ne: [{ $ifNull: ['$resolvedAt', null] }, null] }, { $gt: ['$resolvedAt', '$resolutionDeadline'] }] }, resolvedAt: { $gte: range.from } }] }).sort({ resolutionDeadline: 1 }).limit(25)),
    populate(Issue.find({ ...open, resolutionDeadline: { $gte: now, $lte: new Date(now.getTime() + 8 * 3600 * 1000) } }).sort({ resolutionDeadline: 1 }).limit(15)),
    Promise.all(PRIORITIES.map(async (p) => ({ priority: p, ...(await A.slaCompliance({ ...match, priority: p }, range)) }))),
  ]);
  const decorate = (i) => ({ ...i.toObject(), sla: sla.evaluate(i, now) });
  const [avgRes] = await Promise.all([A.avgResolutionHours(match, range)]);
  return ok(res, { range, compliance, byPriority, breached: breached.map(decorate), atRisk: atRisk.map(decorate), avgResolutionHours: avgRes, calculation: 'calendar-time (24x7), computed from persisted timestamps' });
});

exports.scan = asyncHandler(async (req, res) => ok(res, await sla.scan(), 'SLA scan completed'));
