const { Release, Issue } = require('../models');
const { DONE_STATUSES } = require('../config/constants');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { ok, created } = require('../utils/response');
const { assertProjectAccess, accessibleProjectIds, isAdmin } = require('../services/accessService');
const activity = require('../services/activityService');
const { notify } = require('../services/notificationService');
const { setContainer } = require('./issueController');
const { z, objectId, str, nullableDate } = require('../validators/common');

exports.schemas = {
  create: z.object({ version: str(1, 40, 'Version'), name: z.string().trim().max(120).optional(), description: z.string().trim().max(2000).optional(), project: objectId, releaseDate: nullableDate }),
  update: z.object({ version: str(1, 40, 'Version').optional(), name: z.string().trim().max(120).optional(), description: z.string().trim().max(2000).optional(), releaseDate: nullableDate, releaseNotes: z.string().max(20000).optional(), status: z.enum(['Planned', 'Active']).optional() }),
  issues: z.object({ add: z.array(objectId).max(100).optional(), remove: z.array(objectId).max(100).optional() }),
  complete: z.object({ force: z.boolean().optional() }),
  notes: z.object({ save: z.boolean().optional() }),
};

// Readiness derives purely from linked issue states.
function readiness(issues) {
  const total = issues.length;
  const done = issues.filter((i) => DONE_STATUSES.includes(i.status)).length;
  const openCritical = issues.filter((i) => i.priority === 'Critical' && !DONE_STATUSES.includes(i.status));
  const percent = total ? Math.round((done / total) * 100) : 0;
  let level = 'ready'; let label = 'Ready to release';
  if (!total) { level = 'empty'; label = 'No issues linked yet'; }
  else if (openCritical.length) { level = 'blocked'; label = `Blocked by ${openCritical.length} open critical issue(s)`; }
  else if (done < total) { level = 'at_risk'; label = `${total - done} issue(s) still unresolved`; }
  return { total, resolved: done, unresolved: total - done, openCritical: openCritical.length, percent, level, label };
}

function generateNotes(release, issues) {
  const resolved = issues.filter((i) => DONE_STATUSES.includes(i.status));
  const groups = {};
  resolved.forEach((i) => { (groups[i.type] = groups[i.type] || []).push(i); });
  const order = ['Feature', 'Improvement', 'UI/UX', 'Performance', 'Security', 'Bug'];
  const titles = { Feature: 'New features', Improvement: 'Improvements', 'UI/UX': 'Design updates', Performance: 'Performance', Security: 'Security', Bug: 'Bug fixes' };
  const date = release.releaseDate ? new Date(release.releaseDate).toISOString().slice(0, 10) : 'unscheduled';
  let md = `# Release ${release.version}${release.name ? ` - ${release.name}` : ''}\n\nTarget date: ${date}\n`;
  if (release.description) md += `\n${release.description}\n`;
  order.filter((t) => groups[t]).forEach((t) => { md += `\n## ${titles[t]}\n${groups[t].map((i) => `- ${i.title} (${i.issueKey})`).join('\n')}\n`; });
  if (!resolved.length) md += '\nNo resolved issues are linked to this release yet.\n';
  const unresolved = issues.length - resolved.length;
  if (unresolved) md += `\n## Known open items\n${issues.filter((i) => !DONE_STATUSES.includes(i.status)).map((i) => `- ${i.title} (${i.issueKey}, ${i.status})`).join('\n')}\n`;
  return md;
}

async function loadRelease(user, id) {
  const release = await Release.findOne({ _id: id, organization: user.organization });
  if (!release) throw ApiError.notFound('Release not found');
  const project = await assertProjectAccess(user, release.project);
  return { release, project };
}

exports.list = asyncHandler(async (req, res) => {
  const filter = { organization: req.user.organization };
  if (!isAdmin(req.user)) filter.project = { $in: await accessibleProjectIds(req.user) };
  if (req.query.project) { await assertProjectAccess(req.user, req.query.project); filter.project = req.query.project; }
  if (req.query.status) filter.status = { $in: String(req.query.status).split(',') };
  const releases = await Release.find(filter).sort({ releaseDate: -1, createdAt: -1 }).populate('project', 'name projectKey');
  const issues = await Issue.find({ release: { $in: releases.map((r) => r._id) } }).select('release status priority');
  return ok(res, { items: releases.map((r) => ({ ...r.toObject(), readiness: readiness(issues.filter((i) => String(i.release) === String(r._id))) })) });
});

exports.create = asyncHandler(async (req, res) => {
  const project = await assertProjectAccess(req.user, req.body.project);
  const release = await Release.create({ ...req.body, organization: req.user.organization, createdBy: req.user._id });
  await activity.log({ actor: req.user, action: 'release.created', entityType: 'Release', entityId: release._id, project: project._id, organization: req.user.organization, summary: `Created release ${release.version}` });
  await notify(project.members, { actor: req.user, type: 'release_update', message: `Release ${release.version} was created in ${project.name}`, entityType: 'Release', entityId: release._id, project: project._id });
  return created(res, { release }, 'Release created');
});

exports.get = asyncHandler(async (req, res) => {
  const { release } = await loadRelease(req.user, req.params.id);
  await release.populate('project', 'name projectKey');
  const issues = await Issue.find({ release: release._id }).populate('assignee', 'name avatar').select('issueKey title status priority type assignee');
  return ok(res, { release, issues, readiness: readiness(issues), unresolvedIssues: issues.filter((i) => !DONE_STATUSES.includes(i.status)), completedIssues: issues.filter((i) => DONE_STATUSES.includes(i.status)) });
});

exports.update = asyncHandler(async (req, res) => {
  const { release, project } = await loadRelease(req.user, req.params.id);
  if (release.status === 'Completed') throw ApiError.conflict('Completed releases cannot be edited');
  Object.assign(release, req.body);
  await release.save();
  await activity.log({ actor: req.user, action: 'release.updated', entityType: 'Release', entityId: release._id, project: project._id, organization: req.user.organization, summary: `Updated release ${release.version}` });
  return ok(res, { release }, 'Release updated');
});

exports.remove = asyncHandler(async (req, res) => {
  const { release, project } = await loadRelease(req.user, req.params.id);
  if (release.status === 'Completed') throw ApiError.conflict('Completed releases are part of your history and cannot be deleted');
  await Issue.updateMany({ release: release._id }, { $set: { release: null } });
  await release.deleteOne();
  await activity.log({ actor: req.user, action: 'release.deleted', entityType: 'Release', entityId: release._id, project: project._id, organization: req.user.organization, summary: `Deleted release ${release.version}` });
  return ok(res, null, 'Release deleted');
});

exports.modifyIssues = asyncHandler(async (req, res) => {
  const { release, project } = await loadRelease(req.user, req.params.id);
  if (release.status === 'Completed') throw ApiError.conflict('Completed releases cannot be changed');
  const added = []; const failed = [];
  for (const id of req.body.add || []) {
    try {
      const issue = await Issue.findOne({ _id: id, organization: req.user.organization, project: project._id });
      if (!issue) throw ApiError.badRequest('Issue not found in this project');
      await setContainer(req.user, issue, 'release', release._id);
      added.push(id);
    } catch (e) { failed.push({ id, message: e.message }); }
  }
  if (req.body.remove && req.body.remove.length) await Issue.updateMany({ _id: { $in: req.body.remove }, release: release._id }, { $set: { release: null } });
  await activity.log({ actor: req.user, action: 'release.issues_changed', entityType: 'Release', entityId: release._id, project: project._id, organization: req.user.organization, summary: `Release ${release.version}: +${added.length} / -${(req.body.remove || []).length} issues` });
  return ok(res, { added, failed }, 'Release issues updated');
});

exports.generateNotes = asyncHandler(async (req, res) => {
  const { release } = await loadRelease(req.user, req.params.id);
  const issues = await Issue.find({ release: release._id }).select('issueKey title status type');
  const notes = generateNotes(release, issues);
  if (req.body.save && release.status !== 'Completed') { release.releaseNotes = notes; await release.save(); }
  return ok(res, { releaseNotes: notes, saved: Boolean(req.body.save) }, 'Release notes generated from resolved issues');
});

exports.complete = asyncHandler(async (req, res) => {
  const { release, project } = await loadRelease(req.user, req.params.id);
  if (release.status === 'Completed') throw ApiError.conflict('This release is already completed');
  const issues = await Issue.find({ release: release._id }).select('status priority');
  const r = readiness(issues);
  if (r.openCritical && !req.body.force) throw ApiError.conflict(`${r.openCritical} critical issue(s) are still open. Resolve them or confirm the override.`, { readiness: r });
  release.status = 'Completed'; release.completedAt = new Date();
  if (!release.releaseDate) release.releaseDate = release.completedAt;
  await release.save();
  await activity.log({ actor: req.user, action: 'release.completed', entityType: 'Release', entityId: release._id, project: project._id, organization: req.user.organization, changes: { forced: Boolean(req.body.force && r.openCritical), readiness: r }, summary: `Completed release ${release.version}` });
  await notify(project.members, { actor: req.user, type: 'release_update', message: `Release ${release.version} was completed`, entityType: 'Release', entityId: release._id, project: project._id });
  return ok(res, { release }, 'Release completed');
});
exports._readiness = readiness;
