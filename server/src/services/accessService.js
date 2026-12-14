const { Project } = require('../models');
const { ROLES } = require('../config/constants');
const ApiError = require('../utils/ApiError');
const { isId } = require('../utils/helpers');

const isAdmin = (user) => user.role === ROLES.ADMIN;

// Mongo filter for projects the user may see inside their organisation.
function projectScope(user) {
  const base = { organization: user.organization };
  if (isAdmin(user)) return base;
  return { ...base, $or: [{ owner: user._id }, { members: user._id }] };
}

async function accessibleProjectIds(user) {
  const projects = await Project.find(projectScope(user)).select('_id').lean();
  return projects.map((p) => p._id);
}

// Returns the project or throws 404 (never reveals that a project exists in another org / without access).
async function assertProjectAccess(user, projectId) {
  if (!isId(String(projectId))) throw ApiError.badRequest('Invalid project id');
  const project = await Project.findOne({ _id: projectId, ...projectScope(user) });
  if (!project) throw ApiError.notFound('Project not found');
  return project;
}

const isProjectMember = (project, userId) =>
  String(project.owner) === String(userId) || project.members.some((m) => String(m._id || m) === String(userId));

module.exports = { projectScope, accessibleProjectIds, assertProjectAccess, isProjectMember, isAdmin };
