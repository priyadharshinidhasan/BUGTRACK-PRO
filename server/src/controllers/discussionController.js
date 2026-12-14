const { Discussion, Project } = require('../models');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { ok, created } = require('../utils/response');
const { parsePagination, paginationMeta } = require('../utils/pagination');
const { assertProjectAccess, accessibleProjectIds, isAdmin, isProjectMember } = require('../services/accessService');
const { notify } = require('../services/notificationService');
const activity = require('../services/activityService');
const { z, objectId, str } = require('../validators/common');

exports.schemas = {
  create: z.object({ project: objectId, title: str(3, 200, 'Title'), body: str(1, 8000, 'Message'), mentions: z.array(objectId).max(20).optional() }),
  update: z.object({ title: str(3, 200, 'Title').optional(), body: str(1, 8000, 'Message').optional() }),
  reply: z.object({ body: str(1, 5000, 'Reply'), mentions: z.array(objectId).max(20).optional() }),
  replyUpdate: z.object({ body: str(1, 5000, 'Reply') }),
};

const populate = (q) => q.populate('author', 'name avatar role').populate('replies.author', 'name avatar role').populate('project', 'name projectKey');

async function load(user, id) {
  const d = await Discussion.findOne({ _id: id, organization: user.organization });
  if (!d) throw ApiError.notFound('Discussion not found');
  const project = await assertProjectAccess(user, d.project);
  return { d, project };
}
const onlyMembers = (project, ids = []) => ids.filter((id) => isProjectMember(project, id));

exports.list = asyncHandler(async (req, res) => {
  const filter = { organization: req.user.organization };
  if (!isAdmin(req.user)) filter.project = { $in: await accessibleProjectIds(req.user) };
  if (req.query.project) { await assertProjectAccess(req.user, req.query.project); filter.project = req.query.project; }
  const pg = parsePagination(req.query, { defaultLimit: 20 });
  const [items, total] = await Promise.all([populate(Discussion.find(filter).sort({ lastActivityAt: -1 }).skip(pg.skip).limit(pg.limit)), Discussion.countDocuments(filter)]);
  return ok(res, { items: items.map((d) => ({ ...d.toObject(), replyCount: d.replies.length })), pagination: paginationMeta(pg, total) });
});

exports.create = asyncHandler(async (req, res) => {
  const project = await assertProjectAccess(req.user, req.body.project);
  const mentions = onlyMembers(project, req.body.mentions);
  const d = await Discussion.create({ ...req.body, mentions, author: req.user._id, organization: req.user.organization });
  await activity.log({ actor: req.user, action: 'discussion.created', entityType: 'Discussion', entityId: d._id, project: project._id, organization: req.user.organization, summary: `Started discussion "${d.title}"` });
  await notify(mentions, { actor: req.user, type: 'mention', message: `${req.user.name} mentioned you in "${d.title}"`, entityType: 'Discussion', entityId: d._id, project: project._id });
  return created(res, { discussion: await populate(Discussion.findById(d._id)) }, 'Discussion started');
});

exports.get = asyncHandler(async (req, res) => {
  const { d } = await load(req.user, req.params.id);
  return ok(res, { discussion: await populate(Discussion.findById(d._id)) });
});

exports.update = asyncHandler(async (req, res) => {
  const { d } = await load(req.user, req.params.id);
  if (String(d.author) !== String(req.user._id)) throw ApiError.forbidden('You can only edit your own discussions');
  Object.assign(d, req.body, { editedAt: new Date() });
  await d.save();
  return ok(res, { discussion: await populate(Discussion.findById(d._id)) }, 'Discussion updated');
});

exports.remove = asyncHandler(async (req, res) => {
  const { d } = await load(req.user, req.params.id);
  if (String(d.author) !== String(req.user._id)) throw ApiError.forbidden('You can only delete your own discussions');
  await d.deleteOne();
  return ok(res, null, 'Discussion deleted');
});

exports.reply = asyncHandler(async (req, res) => {
  const { d, project } = await load(req.user, req.params.id);
  const mentions = onlyMembers(project, req.body.mentions);
  d.replies.push({ author: req.user._id, body: req.body.body, mentions });
  d.lastActivityAt = new Date();
  await d.save();
  await notify([d.author, ...d.replies.map((r) => r.author)].filter((id) => !mentions.includes(String(id))), { actor: req.user, type: 'discussion', message: `${req.user.name} replied in "${d.title}"`, entityType: 'Discussion', entityId: d._id, project: project._id });
  await notify(mentions, { actor: req.user, type: 'mention', message: `${req.user.name} mentioned you in "${d.title}"`, entityType: 'Discussion', entityId: d._id, project: project._id });
  return created(res, { discussion: await populate(Discussion.findById(d._id)) }, 'Reply posted');
});

exports.updateReply = asyncHandler(async (req, res) => {
  const { d } = await load(req.user, req.params.id);
  const r = d.replies.id(req.params.replyId);
  if (!r) throw ApiError.notFound('Reply not found');
  if (String(r.author) !== String(req.user._id)) throw ApiError.forbidden('You can only edit your own replies');
  r.body = req.body.body; r.editedAt = new Date();
  await d.save();
  return ok(res, { discussion: await populate(Discussion.findById(d._id)) }, 'Reply updated');
});

exports.removeReply = asyncHandler(async (req, res) => {
  const { d } = await load(req.user, req.params.id);
  const r = d.replies.id(req.params.replyId);
  if (!r) throw ApiError.notFound('Reply not found');
  if (String(r.author) !== String(req.user._id)) throw ApiError.forbidden('You can only delete your own replies');
  r.deleteOne();
  await d.save();
  return ok(res, { discussion: await populate(Discussion.findById(d._id)) }, 'Reply deleted');
});
exports._Project = Project;
