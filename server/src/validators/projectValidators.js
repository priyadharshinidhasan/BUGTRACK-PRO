const { z, objectId, optionalDate, nullableDate, str } = require('./common');
const { PROJECT_STATUSES, PRIORITIES } = require('../config/constants');

const base = {
  name: str(2, 120, 'Project name'),
  description: z.string().trim().max(4000).optional(),
  status: z.enum(PROJECT_STATUSES).optional(),
  priority: z.enum(PRIORITIES).optional(),
  startDate: optionalDate,
  endDate: optionalDate,
  owner: objectId.optional(),
  members: z.array(objectId).max(100).optional(),
};
const dateOrder = (d) => !d.startDate || !d.endDate || d.endDate >= d.startDate;
const dateMsg = { message: 'End date must be on or after the start date', path: ['endDate'] };

module.exports = {
  create: z.object({ ...base, projectKey: z.string().trim().toUpperCase().regex(/^[A-Z][A-Z0-9]{1,5}$/, 'Key must be 2-6 letters/digits, starting with a letter') }).refine(dateOrder, dateMsg),
  update: z.object({ ...base, name: base.name.optional(), endDate: nullableDate, startDate: nullableDate }).refine(dateOrder, dateMsg),
  list: z.object({
    q: z.string().max(100).optional(), status: z.string().max(100).optional(),
    sort: z.enum(['name', '-name', 'updatedAt', '-updatedAt', 'endDate', '-endDate', 'createdAt', '-createdAt']).optional(),
    page: z.coerce.number().optional(), limit: z.coerce.number().optional(),
  }),
  addMembers: z.object({ userIds: z.array(objectId).min(1, 'Select at least one member').max(50) }),
};
