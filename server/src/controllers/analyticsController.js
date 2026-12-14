const asyncHandler = require('../utils/asyncHandler');
const { ok } = require('../utils/response');
const { parseRange } = require('../utils/helpers');
const { PRIORITIES, STATUSES, ISSUE_TYPES, DONE_STATUSES } = require('../config/constants');
const { Issue } = require('../models');
const A = require('../services/analyticsService');

async function prep(req) {
  const range = parseRange(req.query, 30);
  const match = await A.baseMatch(req.user, req.query);
  return { range, match };
}

exports.overview = asyncHandler(async (req, res) => {
  const { range, match } = await prep(req);
  const [avgRes, reopen, sprints, compliance, createdCount, resolvedCount, openCount] = await Promise.all([
    A.avgResolutionHours(match, range), A.reopenRate(match, range), A.sprintCompletion(req.user, match), A.slaCompliance(match, range),
    Issue.countDocuments({ ...match, createdAt: { $gte: range.from, $lte: range.to } }), Issue.countDocuments({ ...match, resolvedAt: { $gte: range.from, $lte: range.to } }),
    Issue.countDocuments({ ...match, status: { $nin: DONE_STATUSES } }),
  ]);
  return ok(res, { range, avgResolution: avgRes, reopenRate: reopen, sprintCompletion: sprints, slaCompliance: compliance, totals: { created: createdCount, resolved: resolvedCount, open: openCount } });
});

exports.issues = asyncHandler(async (req, res) => {
  const { range, match } = await prep(req);
  // Distributions respect the date range via issue creation date.
  const rangeMatch = { ...match, createdAt: { $gte: range.from, $lte: range.to } };
  const [createdVsResolved, byPriority, byType, byStatus, completion, resolution, monthly] = await Promise.all([
    A.createdVsResolved(match, range), A.distribution(rangeMatch, 'priority', PRIORITIES), A.distribution(rangeMatch, 'type', ISSUE_TYPES), A.distribution(rangeMatch, 'status', STATUSES),
    A.projectCompletion(match), A.resolutionTrend(match, range), A.monthlyTrends(match, 6),
  ]);
  return ok(res, { range, createdVsResolved, byPriority, byType, byStatus, projectCompletion: completion, resolutionTrend: resolution, criticalTrend: monthly.map((m) => ({ month: m.label, critical: m.critical })) });
});

exports.workload = asyncHandler(async (req, res) => {
  const { match } = await prep(req);
  return ok(res, { items: await A.workload(match) });
});

exports.sla = asyncHandler(async (req, res) => {
  const { range, match } = await prep(req);
  const byPriority = await Promise.all(PRIORITIES.map(async (p) => ({ priority: p, ...(await A.slaCompliance({ ...match, priority: p }, range)) })));
  return ok(res, { range, overall: await A.slaCompliance(match, range), byPriority });
});
