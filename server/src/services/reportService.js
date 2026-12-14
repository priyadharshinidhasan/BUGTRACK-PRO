const { Issue, Project, Sprint, User } = require('../models');
const { DONE_STATUSES, PRIORITIES, STATUSES } = require('../config/constants');
const A = require('./analyticsService');
const sla = require('./slaService');
const { parseRange } = require('../utils/helpers');

const REPORT_TYPES = ['project', 'developer_performance', 'issue_status', 'priority', 'sprint', 'monthly', 'sla'];
const hours = (ms) => Number((ms / 3600000).toFixed(1));

async function run(type, user, q) {
  const range = parseRange(q, 30);
  const match = await A.baseMatch(user, q);
  const inRange = { ...match, createdAt: { $gte: range.from, $lte: range.to } };
  const now = new Date();

  if (type === 'project') {
    const rows = await Issue.aggregate([{ $match: match }, { $group: { _id: '$project', total: { $sum: 1 }, done: { $sum: { $cond: [{ $in: ['$status', DONE_STATUSES] }, 1, 0] } }, critical: { $sum: { $cond: [{ $and: [{ $eq: ['$priority', 'Critical'] }, { $not: [{ $in: ['$status', DONE_STATUSES] }] }] }, 1, 0] } }, overdue: { $sum: { $cond: [{ $and: [{ $ne: [{ $ifNull: ['$dueDate', null] }, null] }, { $lt: ['$dueDate', now] }, { $not: [{ $in: ['$status', DONE_STATUSES] }] }] }, 1, 0] } } } }]);
    const projects = await Project.find({ _id: { $in: rows.map((r) => r._id) } }).populate('owner', 'name');
    const map = new Map(rows.map((r) => [String(r._id), r]));
    return { columns: [['project', 'Project'], ['key', 'Key'], ['status', 'Status'], ['owner', 'Owner'], ['total', 'Total issues'], ['completed', 'Completed'], ['open', 'Open'], ['critical', 'Open critical'], ['overdue', 'Overdue'], ['progress', 'Progress %']], rows: projects.map((p) => { const r = map.get(String(p._id)); return { project: p.name, key: p.projectKey, status: p.status, owner: p.owner && p.owner.name, total: r.total, completed: r.done, open: r.total - r.done, critical: r.critical, overdue: r.overdue, progress: r.total ? Math.round((r.done / r.total) * 100) : 0 }; }) };
  }
  if (type === 'developer_performance') {
    const rows = await Issue.aggregate([{ $match: { ...match, assignee: { $ne: null } } }, { $group: { _id: '$assignee', assigned: { $sum: 1 }, resolvedInRange: { $sum: { $cond: [{ $and: [{ $ne: [{ $ifNull: ['$resolvedAt', null] }, null] }, { $gte: ['$resolvedAt', range.from] }, { $lte: ['$resolvedAt', range.to] }] }, 1, 0] } }, open: { $sum: { $cond: [{ $in: ['$status', DONE_STATUSES] }, 0, 1] } }, reopened: { $sum: { $cond: [{ $gt: ['$reopenCount', 0] }, 1, 0] } }, avgMs: { $avg: { $cond: [{ $ne: [{ $ifNull: ['$resolvedAt', null] }, null] }, { $subtract: ['$resolvedAt', '$createdAt'] }, null] } } } }]);
    const users = await User.find({ _id: { $in: rows.map((r) => r._id) } }).select('name role');
    const map = new Map(users.map((u) => [String(u._id), u]));
    return { columns: [['developer', 'Developer'], ['role', 'Role'], ['assigned', 'Assigned (total)'], ['open', 'Open now'], ['resolved', 'Resolved in range'], ['reopened', 'Reopened'], ['avgHours', 'Avg resolution (h)']], rows: rows.map((r) => ({ developer: (map.get(String(r._id)) || {}).name, role: (map.get(String(r._id)) || {}).role, assigned: r.assigned, open: r.open, resolved: r.resolvedInRange, reopened: r.reopened, avgHours: r.avgMs ? hours(r.avgMs) : '' })).sort((a, b) => b.resolved - a.resolved) };
  }
  if (type === 'issue_status') {
    const rows = await A.distribution(inRange, 'status', STATUSES);
    const total = rows.reduce((s, r) => s + r.value, 0);
    return { columns: [['status', 'Status'], ['count', 'Issues'], ['share', 'Share %']], rows: rows.map((r) => ({ status: r.name, count: r.value, share: total ? Number(((r.value / total) * 100).toFixed(1)) : 0 })) };
  }
  if (type === 'priority') {
    const rows = await Issue.aggregate([{ $match: inRange }, { $group: { _id: '$priority', total: { $sum: 1 }, open: { $sum: { $cond: [{ $in: ['$status', DONE_STATUSES] }, 0, 1] } }, resolved: { $sum: { $cond: [{ $in: ['$status', DONE_STATUSES] }, 1, 0] } } } }]);
    const map = new Map(rows.map((r) => [r._id, r]));
    return { columns: [['priority', 'Priority'], ['total', 'Total'], ['open', 'Open'], ['resolved', 'Resolved']], rows: PRIORITIES.map((p) => ({ priority: p, total: (map.get(p) || {}).total || 0, open: (map.get(p) || {}).open || 0, resolved: (map.get(p) || {}).resolved || 0 })) };
  }
  if (type === 'sprint') {
    const filter = { organization: user.organization, startDate: { $lte: range.to }, endDate: { $gte: range.from } };
    if (match.project) filter.project = match.project;
    const sprints = await Sprint.find(filter).populate('project', 'name').sort({ startDate: -1 });
    const counts = await Issue.aggregate([{ $match: { sprint: { $in: sprints.map((s) => s._id) } } }, { $group: { _id: '$sprint', total: { $sum: 1 }, done: { $sum: { $cond: [{ $in: ['$status', DONE_STATUSES] }, 1, 0] } } } }]);
    const map = new Map(counts.map((c) => [String(c._id), c]));
    return { columns: [['sprint', 'Sprint'], ['project', 'Project'], ['status', 'Status'], ['start', 'Start'], ['end', 'End'], ['total', 'Issues'], ['completed', 'Completed'], ['percent', 'Completion %']], rows: sprints.map((s) => { const c = s.summary && s.summary.total != null ? { total: s.summary.total, done: s.summary.completed } : map.get(String(s._id)) || { total: 0, done: 0 }; return { sprint: s.name, project: s.project && s.project.name, status: s.status, start: s.startDate.toISOString().slice(0, 10), end: s.endDate.toISOString().slice(0, 10), total: c.total, completed: c.done, percent: c.total ? Math.round((c.done / c.total) * 100) : 0 }; }) };
  }
  if (type === 'monthly') {
    const months = await A.monthlyTrends(match, 12);
    return { columns: [['month', 'Month'], ['created', 'Created'], ['resolved', 'Resolved'], ['critical', 'Critical created'], ['net', 'Net change']], rows: months.map((m) => ({ month: m.month, created: m.created, resolved: m.resolved, critical: m.critical, net: m.created - m.resolved })) };
  }
  if (type === 'sla') {
    const issues = await Issue.find({ ...inRange, resolutionDeadline: { $ne: null } }).populate('assignee', 'name').sort({ createdAt: -1 }).limit(1000).select('issueKey title priority status createdAt responseDeadline resolutionDeadline firstResponseAt resolvedAt assignee');
    return { columns: [['key', 'Issue'], ['title', 'Title'], ['priority', 'Priority'], ['status', 'Status'], ['assignee', 'Assignee'], ['created', 'Created'], ['responseDeadline', 'Response due'], ['firstResponse', 'First response'], ['resolutionDeadline', 'Resolution due'], ['resolved', 'Resolved'], ['response', 'Response SLA'], ['resolution', 'Resolution SLA']], rows: issues.map((i) => { const e = sla.evaluate(i, now); return { key: i.issueKey, title: i.title, priority: i.priority, status: i.status, assignee: i.assignee && i.assignee.name, created: i.createdAt, responseDeadline: i.responseDeadline, firstResponse: i.firstResponseAt, resolutionDeadline: i.resolutionDeadline, resolved: i.resolvedAt, response: e.response, resolution: e.resolution }; }) };
  }
  return null;
}

module.exports = { run, REPORT_TYPES };
