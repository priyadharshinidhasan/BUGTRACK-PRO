const { Issue, Project, ActivityLog } = require('../models');
const { DONE_STATUSES, STATUSES, PRIORITIES } = require('../config/constants');
const asyncHandler = require('../utils/asyncHandler');
const { ok } = require('../utils/response');
const { parseRange } = require('../utils/helpers');
const A = require('../services/analyticsService');
const { projectScope } = require('../services/accessService');
const { activityFilter } = require('./_scope');

const OPEN = { $nin: DONE_STATUSES };
const pct = (cur, prev) => (prev === 0 ? (cur > 0 ? 100 : null) : Math.round(((cur - prev) / prev) * 100));

exports.overview = asyncHandler(async (req, res) => {
  const range = parseRange(req.query, 30);
  const match = await A.baseMatch(req.user, { project: req.query.project });
  const now = new Date();
  const span = range.to - range.from;
  const prev = { from: new Date(range.from - span), to: range.from };
  const projectFilter = projectScope(req.user);
  const count = (extra = {}) => Issue.countDocuments({ ...match, ...extra });

  const [totalProjects, activeProjects, totalIssues, openIssues, inProgress, inReview, resolved, critical, overdue,
    createdNow, createdPrev, resolvedNow, resolvedPrev] = await Promise.all([
    Project.countDocuments(projectFilter), Project.countDocuments({ ...projectFilter, status: 'Active' }),
    count(), count({ status: 'Open' }), count({ status: 'In Progress' }), count({ status: 'In Review' }),
    count({ status: { $in: DONE_STATUSES } }), count({ priority: 'Critical', status: OPEN }), count({ dueDate: { $lt: now }, status: OPEN }),
    count({ createdAt: { $gte: range.from, $lte: range.to } }), count({ createdAt: { $gte: prev.from, $lt: prev.to } }),
    count({ resolvedAt: { $gte: range.from, $lte: range.to } }), count({ resolvedAt: { $gte: prev.from, $lt: prev.to } }),
  ]);

  const soon = new Date(now.getTime() + 7 * 864e5);
  const lean = (q) => q.populate('assignee', 'name avatar').populate('project', 'name projectKey').select('issueKey title status priority dueDate assignee project updatedAt');
  const [myIssues, deadlines, criticalAlerts, overdueList, recentProjects, recentActivity] = await Promise.all([
    lean(Issue.find({ ...match, assignee: req.user._id, status: OPEN }).sort({ dueDate: 1, updatedAt: -1 }).limit(6)),
    lean(Issue.find({ ...match, dueDate: { $gte: now, $lte: soon }, status: OPEN }).sort({ dueDate: 1 }).limit(6)),
    lean(Issue.find({ ...match, priority: 'Critical', status: OPEN }).sort({ createdAt: -1 }).limit(5)),
    lean(Issue.find({ ...match, dueDate: { $lt: now }, status: OPEN }).sort({ dueDate: 1 }).limit(6)),
    Project.find(projectFilter).sort({ updatedAt: -1 }).limit(5).populate('owner', 'name').select('name projectKey status updatedAt owner endDate'),
    ActivityLog.find(await activityFilter(req.user)).sort({ createdAt: -1 }).limit(8).populate('actor', 'name avatar').populate('project', 'name projectKey'),
  ]);
  const withProgress = await require('./projectController').withStats(recentProjects);

  return ok(res, {
    range,
    kpis: {
      totalProjects, activeProjects, totalIssues, openIssues, inProgress, inReview, resolved, critical, overdue,
      trends: { created: pct(createdNow, createdPrev), resolved: pct(resolvedNow, resolvedPrev), createdInRange: createdNow, resolvedInRange: resolvedNow },
    },
    myAssignedIssues: myIssues, upcomingDeadlines: deadlines, criticalAlerts, overdueTasks: overdueList, recentProjects: withProgress, recentActivity,
  });
});

exports.trends = asyncHandler(async (req, res) => {
  const range = parseRange(req.query, 30);
  const match = await A.baseMatch(req.user, { project: req.query.project });
  const [createdVsResolved, monthly, byPriority, byStatus, completion, resolution] = await Promise.all([
    A.createdVsResolved(match, range), A.monthlyTrends(match, 6), A.distribution(match, 'priority', PRIORITIES), A.distribution(match, 'status', STATUSES),
    A.projectCompletion(match), A.resolutionTrend(match, range),
  ]);
  return ok(res, { range, createdVsResolved, monthly, byPriority, byStatus, projectCompletion: completion, resolutionTrend: resolution });
});

exports.workload = asyncHandler(async (req, res) => {
  const match = await A.baseMatch(req.user, { project: req.query.project });
  return ok(res, { items: await A.workload(match) });
});
