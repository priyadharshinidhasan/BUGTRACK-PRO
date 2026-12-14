const ApiError = require('../utils/ApiError');
const { can } = require('../config/permissions');

const requirePermission = (permission) => (req, res, next) => {
  if (!req.user) return next(ApiError.unauthorized());
  if (!can(req.user.role, permission)) return next(ApiError.forbidden());
  return next();
};
const requireRoles = (...roles) => (req, res, next) => {
  if (!req.user) return next(ApiError.unauthorized());
  if (!roles.includes(req.user.role)) return next(ApiError.forbidden());
  return next();
};
module.exports = { requirePermission, requireRoles };
