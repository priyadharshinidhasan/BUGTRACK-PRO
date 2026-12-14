const { ROLES } = require('./constants');
const { ADMIN, PM, DEV, QA } = ROLES;

// Single source of truth for role capabilities. Enforced by requirePermission() on the API.
const PERMISSIONS = {
  'user:manage': [ADMIN],
  'project:create': [ADMIN, PM],
  'project:manage': [ADMIN, PM],
  'project:delete': [ADMIN],
  'issue:create': [ADMIN, PM, QA],
  'issue:assign': [ADMIN, PM],
  'issue:delete': [ADMIN, PM],
  'issue:bulk': [ADMIN, PM],
  'sprint:manage': [ADMIN, PM],
  'release:manage': [ADMIN, PM],
  'sla:manage': [ADMIN],
  'settings:manage': [ADMIN],
  'audit:view': [ADMIN],
  'analytics:view': [ADMIN, PM, DEV, QA],
  'report:view': [ADMIN, PM, QA],
  'comment:create': [ADMIN, PM, DEV, QA],
  'discussion:create': [ADMIN, PM, DEV, QA],
};

const can = (role, permission) => (PERMISSIONS[permission] || []).includes(role);
module.exports = { PERMISSIONS, can };
