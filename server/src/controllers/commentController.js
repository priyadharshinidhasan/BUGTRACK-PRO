const { Comment, Issue, Project } = require('../models');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { ok, created } = require('../utils/response');
const { loadIssue } = require('../services/issueService');
const { isProjectMember } = require('../services/accessService');
const { notify } = require('../services/notificationService');
const activity = require('../services/activityService');
const { ROLES } = require('../config/constants');

// Only users who can access the project may be mentioned.
async function validMentions(issue, ids = []) {
  if (!ids.length) return [];
  const project = await Project.findById(issue.project).select('owner members');
  return ids.filter((id) => isProjectMember(project, id));
}

exports.list = asyncHandler(async (req, res) => {
  const issue = await loadIssue(req.user, req.params.id);
  const items = await Comment.find({ issue: issue._id }).sort({ createdAt: 1 }).populate('author mentions', 'name avatar role');
  return ok(res, { items });
});

exports.create = asyncHandler(async (req, res) => {
  const issue = await loadIssue(req.user, req.params.id);
  if (req.body.parentComment) {
    const parent = await Comment.findOne({ _id: req.body.parentComment, issue: issue._id });
    if (!parent) throw ApiError.badRequest('Parent comment not found on this issue');
  }
  const mentions = await validMentions(issue, req.body.mentions);
  const comment = await Comment.create({ issue: issue._id, author: req.user._id, content: req.body.content, parentComment: req.body.parentComment || null, mentions });
  // First response for SLA purposes: first comment from someone other than the reporter.
  if (!issue.firstResponseAt && String(issue.reporter) !== String(req.user._id)) issue.firstResponseAt = new Date();
  if (!issue.watchers.some((w) => String(w) === String(req.user._id))) issue.watchers.push(req.user._id);
  issue.updatedAt = new Date();
  await issue.save();
  await activity.log({ actor: req.user, action: 'comment.added', entityType: 'Issue', entityId: issue._id, project: issue.project, organization: req.user.organization, summary: `Commented on ${issue.issueKey}` });
  const mentioned = new Set(mentions.map(String));
  await notify(issue.watchers.filter((w) => !mentioned.has(String(w))), { actor: req.user, type: 'comment', message: `${req.user.name} commented on ${issue.issueKey}`, entityType: 'Issue', entityId: issue._id, project: issue.project });
  await notify(mentions, { actor: req.user, type: 'mention', message: `${req.user.name} mentioned you on ${issue.issueKey}`, entityType: 'Issue', entityId: issue._id, project: issue.project });
  return created(res, { comment: await Comment.findById(comment._id).populate('author mentions', 'name avatar role') }, 'Comment added');
});

async function ownComment(req) {
  const comment = await Comment.findById(req.params.id);
  if (!comment) throw ApiError.notFound('Comment not found');
  const issue = await loadIssue(req.user, comment.issue); // access check through the issue
  return { comment, issue };
}

exports.update = asyncHandler(async (req, res) => {
  const { comment, issue } = await ownComment(req);
  if (String(comment.author) !== String(req.user._id)) throw ApiError.forbidden('You can only edit your own comments');
  comment.content = req.body.content;
  comment.mentions = await validMentions(issue, req.body.mentions);
  comment.editedAt = new Date();
  await comment.save();
  return ok(res, { comment: await Comment.findById(comment._id).populate('author mentions', 'name avatar role') }, 'Comment updated');
});

exports.remove = asyncHandler(async (req, res) => {
  const { comment, issue } = await ownComment(req);
  if (String(comment.author) !== String(req.user._id)) throw ApiError.forbidden('You can only delete your own comments');
  await Comment.deleteMany({ $or: [{ _id: comment._id }, { parentComment: comment._id }] });
  await activity.log({ actor: req.user, action: 'comment.deleted', entityType: 'Issue', entityId: issue._id, project: issue.project, organization: req.user.organization, summary: `Deleted a comment on ${issue.issueKey}` });
  return ok(res, null, 'Comment deleted');
});
exports._unused = { Issue, ROLES };
