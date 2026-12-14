const { ActivityLog } = require('../models');

async function log({ actor, action, entityType, entityId, project, organization, changes, summary }) {
  try {
    return await ActivityLog.create({
      actor: actor && (actor._id || actor), action, entityType, entityId, project, organization, changes, summary,
    });
  } catch (err) {
    // Auditing must never break the primary operation, but it must not be silent either.
    console.error('[activity] failed to record', action, err.message);
    return null;
  }
}

// Shallow diff of tracked fields: { field: { from, to } }
function diff(before, after, fields) {
  const changes = {};
  const norm = (v) => (v && v._id ? String(v._id) : v instanceof Date ? v.toISOString() : Array.isArray(v) ? JSON.stringify(v.map(String)) : v == null ? null : String(v));
  fields.forEach((f) => {
    if (norm(before[f]) !== norm(after[f])) changes[f] = { from: norm(before[f]), to: norm(after[f]) };
  });
  return changes;
}
module.exports = { log, diff };
