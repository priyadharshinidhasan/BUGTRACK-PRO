const asyncHandler = require('../utils/asyncHandler');
const { ok } = require('../utils/response');
const ApiError = require('../utils/ApiError');
const { toCsv } = require('../utils/csv');
const { run, REPORT_TYPES } = require('../services/reportService');
const activity = require('../services/activityService');

async function build(req) {
  const { type } = req.query;
  if (!REPORT_TYPES.includes(type)) throw ApiError.badRequest(`type must be one of: ${REPORT_TYPES.join(', ')}`);
  const result = await run(type, req.user, req.query);
  return { type, columns: result.columns.map(([key, label]) => ({ key, label })), rows: result.rows };
}

exports.types = asyncHandler(async (req, res) => ok(res, { types: REPORT_TYPES }));
exports.generate = asyncHandler(async (req, res) => {
  const r = await build(req);
  return ok(res, { ...r, generatedAt: new Date(), count: r.rows.length });
});
exports.export = asyncHandler(async (req, res) => {
  const r = await build(req);
  await activity.log({ actor: req.user, action: 'report.exported', entityType: 'Report', organization: req.user.organization, summary: `Exported ${r.type} report (${r.rows.length} rows)` });
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="bugtrack-${r.type}-${new Date().toISOString().slice(0, 10)}.csv"`);
  res.send(`\uFEFF${toCsv(r.columns, r.rows)}`);
});
