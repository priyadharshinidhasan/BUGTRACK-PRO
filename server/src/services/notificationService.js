const { Notification, User } = require('../models');

const PREF_KEY = {
  assignment: 'assignment', reassignment: 'assignment', status_change: 'status_change', priority_change: 'priority_change',
  comment: 'comment', mention: 'mention', critical_issue: 'assignment', deadline_upcoming: 'deadline', deadline_overdue: 'deadline',
  sla_breach: 'sla', sprint_update: 'sprint_release', release_update: 'sprint_release', discussion: 'comment',
};

// Creates in-app notifications. The acting user never notifies themself; users can opt out per category.
async function notify(recipientIds, { actor, type, message, entityType, entityId, project }) {
  const unique = [...new Set((recipientIds || []).filter(Boolean).map(String))].filter((id) => !actor || id !== String(actor._id || actor));
  if (!unique.length) return [];
  const users = await User.find({ _id: { $in: unique }, isActive: true }).select('notificationPrefs');
  const docs = users
    .filter((u) => {
      const prefs = u.notificationPrefs;
      const v = prefs && prefs.get ? prefs.get(PREF_KEY[type]) : undefined;
      return v !== false;
    })
    .map((u) => ({
      recipient: u._id, actor: actor ? actor._id || actor : null, type, message,
      relatedEntityType: entityType, relatedEntityId: entityId, project,
    }));
  if (!docs.length) return [];
  return Notification.insertMany(docs);
}
module.exports = { notify };
