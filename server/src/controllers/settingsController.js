const { Organization } = require('../models');
const { PRIORITIES, STATUSES, TRANSITIONS, ROLE_TRANSITIONS, ROLE_LABELS, ISSUE_TYPES, PROJECT_STATUSES } = require('../config/constants');
const { PERMISSIONS } = require('../config/permissions');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const { ok } = require('../utils/response');
const { z, str } = require('../validators/common');
const activity = require('../services/activityService');

exports.schemas = {
  org: z.object({
    name: str(2, 120, 'Organization name').optional(), description: z.string().trim().max(1000).optional(),
    issuePrefix: z.string().trim().toUpperCase().regex(/^[A-Z]{2,5}$/, 'Prefix must be 2-5 letters').optional(),
    settings: z.object({
      publicRegistration: z.boolean().optional(), defaultProjectStatus: z.enum(['Planning', 'Active']).optional(),
      defaultIssueType: z.enum(ISSUE_TYPES).optional(), categories: z.array(z.string().trim().min(1).max(40)).max(30).optional(), timezone: z.string().max(60).optional(),
    }).optional(),
  }),
};

exports.get = asyncHandler(async (req, res) => {
  const org = await Organization.findById(req.user.organization);
  if (!org) throw ApiError.notFound('Organization not found');
  return ok(res, {
    organization: org,
    workflow: { statuses: STATUSES, transitions: TRANSITIONS, roleTransitions: ROLE_TRANSITIONS, note: 'The workflow is defined in code (server/src/config/constants.js) and enforced by the API.' },
    priorities: PRIORITIES, issueTypes: ISSUE_TYPES, projectStatuses: PROJECT_STATUSES,
    access: { roles: ROLE_LABELS, permissions: PERMISSIONS, note: 'Permissions are enforced on the server. Roles are assigned in User Management.' },
  });
});

exports.updateOrganization = asyncHandler(async (req, res) => {
  const org = await Organization.findById(req.user.organization);
  const { settings, ...rest } = req.body;
  Object.assign(org, rest);
  if (settings) Object.keys(settings).forEach((k) => { org.settings[k] = settings[k]; });
  await org.save();
  await activity.log({ actor: req.user, action: 'settings.updated', entityType: 'Organization', entityId: org._id, organization: org._id, summary: 'Updated organization settings' });
  return ok(res, { organization: org }, 'Settings saved');
});
