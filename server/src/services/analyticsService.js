const { Issue, Project, Sprint, ActivityLog } = require('../models');
const { DONE_STATUSES, PRIORITIES, STATUSES } = require('../config/constants');
const { accessibleProjectIds, isAdmin } = require('./accessService');
const { oid, csvList, isId, parseRange } = require('../utils/helpers');

// Base $match applied to every aggregation: organisation + project access scope + optional user filters.
async function baseMatch(user, q = {}) {
  const m = { organization: user.organization };
  let scope = null;
  if (!isAdmin(user)) scope = (await accessibleProjectIds(user)).map(String);
  let projects = csvList(q.project).filter(isId);
  if (scope) projects = projects.length ? projects.filter((p) => scope.includes(p)) : scope;
  if (projects.length || scope) m.project = { $in: (projects.length ? projects : scope || []).map(oid) };
  if (q.developer && isId(q.developer)) m.assignee = oid(q.developer);
  if (q.priority) m.priority = { $in: csvList(q.priority).filter((p) => PRIORITIES.includes(p)) };
  if (q.status) m.status = { $in: csvList(q.status).filter((s) => STATUSES.includes(s)) };
  return m;
}

const dayKey = (d) => d.toISOString().slice(0, 10);
function buckets(from, to) {
  const days = Math.ceil((to - from) / 864e5);
  const unit = days > 45 ? 'week' : 'day';
  return unit;
}
function startOfWeek(d) { const x = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())); x.setUTCDate(x.getUTCDate() - ((x.getUTCDay() + 6) % 7)); return x; }

async function createdVsResolved(match, { from, to }) {
  const unit = buckets(from, to);
  const fmt = unit === 'day' ? { $dateToString: { format: '%Y-%m-%d', date: '$d' } } : { $dateToString: { format: '%Y-%m-%d', date: { $dateTrunc: { date: '$d', unit: 'week', startOfWeek: 'monday' } } } };
  const run = (field) => Issue.aggregate([
    { $match: { ...match, [field]: { $gte: from, $lte: to } } },
    { $project: { d: `$${field}` } },
    { $group: { _id: fmt, count: { $sum: 1 } } },
  ]);
  const [created, resolved] = await Promise.all([run('createdAt'), run('resolvedAt')]);
  const c = new Map(created.map((r) => [r._id, r.count])); const r = new Map(resolved.map((x) => [x._id, x.count]));
  const series = [];
  const cursor = unit === 'day' ? new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate())) : startOfWeek(from);
  const step = unit === 'day' ? 1 : 7;
  while (cursor <= to) { const k = dayKey(cursor); series.push({ date: k, created: c.get(k) || 0, resolved: r.get(k) || 0 }); cursor.setUTCDate(cursor.getUTCDate() + step); }
  return { unit, series };
}

async function monthlyTrends(match, months = 6) {
  const now = new Date();
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (months - 1), 1));
  const run = (field, extra = {}) => Issue.aggregate([
    { $match: { ...match, [field]: { $gte: start }, ...extra } },
    { $group: { _id: { $dateToString: { format: '%Y-%m', date: `$${field}` } }, count: { $sum: 1 } } },
  ]);
  const [created, resolved, critical] = await Promise.all([run('createdAt'), run('resolvedAt'), run('createdAt', { priority: 'Critical' })]);
  const map = (rows) => new Map(rows.map((r) => [r._id, r.count]));
  const c = map(created); const r = map(resolved); const k = map(critical);
  return Array.from({ length: months }, (_, i) => {
    const d = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + i, 1));
    const key = d.toISOString().slice(0, 7);
    return { month: key, label: d.toLocaleString('en', { month: 'short', timeZone: 'UTC' }), created: c.get(key) || 0, resolved: r.get(key) || 0, critical: k.get(key) || 0 };
  });
}

async function distribution(match, field, order) {
  const rows = await Issue.aggregate([{ $match: match }, { $group: { _id: `$${field}`, count: { $sum: 1 } } }]);
  const map = new Map(rows.map((r) => [r._id, r.count]));
  const keys = order || [...map.keys()];
  return keys.map((k) => ({ name: k, value: map.get(k) || 0 }));
}

async function resolutionTrend(match, { from, to }) {
  const unit = buckets(from, to) === 'day' ? 'day' : 'week';
  const rows = await Issue.aggregate([
    { $match: { ...match, resolvedAt: { $gte: from, $lte: to } } },
    { $project: { d: '$resolvedAt', hours: { $divide: [{ $subtract: ['$resolvedAt', '$createdAt'] }, 3600000] } } },
    { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: { $dateTrunc: { date: '$d', unit, startOfWeek: 'monday' } } } }, avgHours: { $avg: '$hours' }, count: { $sum: 1 } } },
    { $sort: { _id: 1 } },
  ]);
  return rows.map((r) => ({ date: r._id, avgHours: Number(r.avgHours.toFixed(1)), resolved: r.count }));
}

async function avgResolutionHours(match, { from, to }) {
  const [r] = await Issue.aggregate([
    { $match: { ...match, resolvedAt: { $gte: from, $lte: to } } },
    { $group: { _id: null, avg: { $avg: { $divide: [{ $subtract: ['$resolvedAt', '$createdAt'] }, 3600000] } }, n: { $sum: 1 } } },
  ]);
  return r ? { hours: Number(r.avg.toFixed(1)), sample: r.n } : { hours: null, sample: 0 };
}

async function workload(match) {
  const now = new Date();
  const rows = await Issue.aggregate([
    { $match: { ...match, assignee: { $ne: null }, status: { $nin: DONE_STATUSES } } },
    { $group: { _id: '$assignee', open: { $sum: 1 }, critical: { $sum: { $cond: [{ $eq: ['$priority', 'Critical'] }, 1, 0] } }, overdue: { $sum: { $cond: [{ $and: [{ $ne: [{ $ifNull: ['$dueDate', null] }, null] }, { $lt: ['$dueDate', now] }] }, 1, 0] } }, inProgress: { $sum: { $cond: [{ $eq: ['$status', 'In Progress'] }, 1, 0] } }, effort: { $sum: { $ifNull: ['$estimatedEffort', 0] } } } },
    { $lookup: { from: 'users', localField: '_id', foreignField: '_id', as: 'u' } }, { $unwind: '$u' },
    { $project: { _id: 0, userId: '$_id', name: '$u.name', role: '$u.role', avatar: '$u.avatar', open: 1, critical: 1, overdue: 1, inProgress: 1, effort: 1 } },
    { $sort: { open: -1 } },
  ]);
  const avg = rows.length ? rows.reduce((s, r) => s + r.open, 0) / rows.length : 0;
  // "High" load = clearly above the team average (and at least 5 open issues); a hint for the manager, never an automatic action.
  return rows.map((r) => ({ ...r, load: r.open >= 5 && r.open > avg * 1.5 ? 'high' : r.open <= avg * 0.5 ? 'light' : 'normal' }));
}

async function projectCompletion(match) {
  const rows = await Issue.aggregate([
    { $match: { ...match } },
    { $group: { _id: '$project', total: { $sum: 1 }, done: { $sum: { $cond: [{ $in: ['$status', DONE_STATUSES] }, 1, 0] } } } },
    { $lookup: { from: 'projects', localField: '_id', foreignField: '_id', as: 'p' } }, { $unwind: '$p' },
    { $project: { _id: 0, projectId: '$_id', name: '$p.name', projectKey: '$p.projectKey', total: 1, done: 1, completion: { $round: [{ $multiply: [{ $divide: ['$done', '$total'] }, 100] }, 0] } } },
    { $sort: { total: -1 } }, { $limit: 12 },
  ]);
  return rows;
}

async function slaCompliance(match, { from, to }) {
  const now = new Date();
  const [r] = await Issue.aggregate([
    { $match: { ...match, createdAt: { $gte: from, $lte: to }, resolutionDeadline: { $ne: null } } },
    { $project: {
      respEval: { $cond: [{ $ne: [{ $ifNull: ['$firstResponseAt', null] }, null] }, 1, { $cond: [{ $lt: ['$responseDeadline', now] }, 1, 0] }] },
      respMet: { $cond: [{ $ne: [{ $ifNull: ['$firstResponseAt', null] }, null] }, { $cond: [{ $lte: ['$firstResponseAt', '$responseDeadline'] }, 1, 0] }, 0] },
      resEval: { $cond: [{ $ne: [{ $ifNull: ['$resolvedAt', null] }, null] }, 1, { $cond: [{ $lt: ['$resolutionDeadline', now] }, 1, 0] }] },
      resMet: { $cond: [{ $ne: [{ $ifNull: ['$resolvedAt', null] }, null] }, { $cond: [{ $lte: ['$resolvedAt', '$resolutionDeadline'] }, 1, 0] }, 0] },
    } },
    { $group: { _id: null, respEval: { $sum: '$respEval' }, respMet: { $sum: '$respMet' }, resEval: { $sum: '$resEval' }, resMet: { $sum: '$resMet' } } },
  ]);
  const pct = (a, b) => (b ? Math.round((a / b) * 100) : null);
  if (!r) return { response: null, resolution: null, overall: null, evaluated: 0 };
  return { response: pct(r.respMet, r.respEval), resolution: pct(r.resMet, r.resEval), overall: pct(r.respMet + r.resMet, r.respEval + r.resEval), evaluated: r.resEval };
}

async function reopenRate(match, { from, to }) {
  const [r] = await Issue.aggregate([
    { $match: { ...match, createdAt: { $gte: from, $lte: to } } },
    { $group: { _id: null, everDone: { $sum: { $cond: [{ $or: [{ $ne: [{ $ifNull: ['$resolvedAt', null] }, null] }, { $gt: ['$reopenCount', 0] }] }, 1, 0] } }, reopened: { $sum: { $cond: [{ $gt: ['$reopenCount', 0] }, 1, 0] } } } },
  ]);
  return r && r.everDone ? { percent: Number(((r.reopened / r.everDone) * 100).toFixed(1)), reopened: r.reopened, resolvedEver: r.everDone } : { percent: null, reopened: 0, resolvedEver: 0 };
}

async function sprintCompletion(user, match) {
  const filter = { organization: user.organization, status: 'Completed' };
  if (match.project) filter.project = match.project;
  const sprints = await Sprint.find(filter).sort({ completedAt: -1 }).limit(10).select('name summary project completedAt').lean();
  const rows = sprints.filter((s) => s.summary && s.summary.total).map((s) => ({ name: s.name, total: s.summary.total, completed: s.summary.completed, percent: Math.round((s.summary.completed / s.summary.total) * 100) }));
  const percent = rows.length ? Math.round(rows.reduce((a, r) => a + r.percent, 0) / rows.length) : null;
  return { percent, sprints: rows.reverse() };
}

// Burndown from recorded events: remaining = scope - issues whose latest status event on/before that day is Resolved/Closed.
async function burndown(sprint, issues) {
  if (!sprint.startedAt) return { series: [], note: 'Burndown appears once the sprint has started.' };
  const ids = issues.map((i) => i._id);
  // All recorded events are replayed (including those before the sprint started) so issues that were already done count as done.
  const events = await ActivityLog.find({ action: 'issue.status_changed', entityId: { $in: ids } }).sort({ createdAt: 1 }).select('entityId changes createdAt').lean();
  const start = new Date(Date.UTC(sprint.startedAt.getUTCFullYear(), sprint.startedAt.getUTCMonth(), sprint.startedAt.getUTCDate()));
  const end = new Date(Math.min(Date.now(), (sprint.completedAt || sprint.endDate).getTime()));
  const total = sprint.scopeAtStart != null ? Math.max(sprint.scopeAtStart, issues.length) : issues.length;
  const lastState = new Map(); // issueId -> done?
  issues.forEach((i) => { lastState.set(String(i._id), false); });
  const series = []; let ei = 0;
  const days = Math.max(Math.ceil((sprint.endDate - start) / 864e5), 1);
  for (let d = new Date(start); d <= end; d.setUTCDate(d.getUTCDate() + 1)) {
    const eod = new Date(d.getTime() + 864e5 - 1);
    while (ei < events.length && events[ei].createdAt <= eod) { const e = events[ei]; lastState.set(String(e.entityId), DONE_STATUSES.includes(e.changes && e.changes.status && e.changes.status.to)); ei += 1; }
    const done = [...lastState.values()].filter(Boolean).length;
    const dayIndex = Math.round((d - start) / 864e5);
    series.push({ date: dayKey(d), remaining: Math.max(total - done, 0), ideal: Number(Math.max(total - (total / days) * dayIndex, 0).toFixed(1)) });
  }
  return { series, total, note: 'Built from recorded status-change events. Issues added after the sprint started are counted in the total from the first day shown.' };
}

module.exports = { baseMatch, createdVsResolved, monthlyTrends, distribution, resolutionTrend, avgResolutionHours, workload, projectCompletion, slaCompliance, reopenRate, sprintCompletion, burndown, parseRange, Project };
