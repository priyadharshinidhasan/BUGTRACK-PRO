const { ActivityLog } = require('../models');
const asyncHandler = require('../utils/asyncHandler');
const { ok } = require('../utils/response');
const { parsePagination, paginationMeta } = require('../utils/pagination');
const { accessibleProjectIds, isAdmin } = require('../services/accessService');
const { isId, csvList } = require('../utils/helpers');

// Admins see the full audit trail. Everyone else only sees activity that belongs to projects they can access.
async function scopedFilter(user, query = {}) {
  const filter = { organization: user.organization };
  if (!isAdmin(user)) filter.project = { $in: await accessibleProjectIds(user) };
  if (query.project && isId(query.project)) {
    if (filter.project) filter.project = { $in: filter.project.$in.filter((p) => String(p) === query.project) };
    else filter.project = query.project;
  }
  if (query.actor && isId(query.actor)) filter.actor = query.actor;
  if (query.entityType) filter.entityType = { $in: csvList(query.entityType) };
  if (query.action) filter.action = { $regex: `^${String(query.action).replace(/[^a-z._]/gi, '')}` };
  if (query.from || query.to) { filter.createdAt = {}; if (query.from) filter.createdAt.$gte = new Date(query.from); if (query.to) filter.createdAt.$lte = new Date(query.to); }
  return filter;
}
exports.scopedFilter = scopedFilter;

exports.list = asyncHandler(async (req, res) => {
  const pg = parsePagination(req.query, { defaultLimit: 25, maxLimit: 100 });
  const filter = await scopedFilter(req.user, req.query);
  const [items, total] = await Promise.all([
    ActivityLog.find(filter).sort({ createdAt: -1 }).skip(pg.skip).limit(pg.limit).populate('actor', 'name avatar').populate('project', 'name projectKey'),
    ActivityLog.countDocuments(filter),
  ]);
  return ok(res, { items, pagination: paginationMeta(pg, total) });
});
