const { z, objectId, nullableDate, str } = require('./common');
const { ISSUE_TYPES, PRIORITIES, STATUSES, LINK_TYPES } = require('../config/constants');

const labels = z.array(z.string().trim().min(1).max(30)).max(15);
const fields = {
  title: str(3, 200, 'Title'),
  description: z.string().trim().max(10000).optional(),
  type: z.enum(ISSUE_TYPES).optional(),
  priority: z.enum(PRIORITIES, { errorMap: () => ({ message: `Priority must be one of: ${PRIORITIES.join(', ')}` }) }).optional(),
  category: z.string().trim().max(60).optional(),
  labels: labels.optional(),
  assignee: objectId.nullable().optional(),
  dueDate: nullableDate,
  estimatedEffort: z.coerce.number().min(0).max(10000).optional(),
  actualEffort: z.coerce.number().min(0).max(10000).optional(),
  environment: z.string().trim().max(500).optional(),
  reproductionSteps: z.string().trim().max(5000).optional(),
  expectedResult: z.string().trim().max(2000).optional(),
  actualResult: z.string().trim().max(2000).optional(),
  parent: objectId.nullable().optional(),
};

module.exports = {
  create: z.object({ ...fields, project: objectId }),
  update: z.object({ ...fields, title: fields.title.optional() }),
  status: z.object({ status: z.enum(STATUSES, { errorMap: () => ({ message: `Status must be one of: ${STATUSES.join(', ')}` }) }), reason: z.string().trim().max(2000).optional() }),
  assign: z.object({ assignee: objectId.nullable() }),
  bulk: z.object({
    ids: z.array(objectId).min(1).max(100),
    patch: z.object({
      status: z.enum(STATUSES).optional(), priority: z.enum(PRIORITIES).optional(), assignee: objectId.nullable().optional(),
      sprint: objectId.nullable().optional(), release: objectId.nullable().optional(), addLabels: labels.optional(), reason: z.string().max(2000).optional(),
    }).refine((p) => Object.keys(p).length > 0, 'Provide at least one field to update'),
  }),
  link: z.object({ issue: objectId, type: z.enum(LINK_TYPES) }),
  list: z.object({
    project: z.string().optional(), status: z.string().optional(), priority: z.string().optional(), type: z.string().optional(),
    assignee: z.string().optional(), reporter: z.string().optional(), sprint: z.string().optional(), release: z.string().optional(),
    q: z.string().max(100).optional(), overdue: z.enum(['true', 'false']).optional(), backlog: z.enum(['true', 'false']).optional(),
    dueFrom: z.string().optional(), dueTo: z.string().optional(), label: z.string().max(30).optional(),
    sort: z.string().regex(/^-?(createdAt|updatedAt|dueDate|priority|status|issueKey|title)$/).optional(),
    page: z.coerce.number().optional(), limit: z.coerce.number().optional(),
  }),
  suggestPriority: z.object({
    type: z.enum(ISSUE_TYPES).optional(), severity: z.enum(['blocker', 'major', 'minor', 'cosmetic']).optional(),
    affectedUsers: z.coerce.number().min(0).max(1e9).optional(), businessImpact: z.enum(['high', 'medium', 'low']).optional(),
    securityImpact: z.boolean().optional(), blocksRelease: z.boolean().optional(),
  }),
  comment: z.object({ content: str(1, 5000, 'Comment'), parentComment: objectId.nullable().optional(), mentions: z.array(objectId).max(20).optional() }),
  commentUpdate: z.object({ content: str(1, 5000, 'Comment'), mentions: z.array(objectId).max(20).optional() }),
};
