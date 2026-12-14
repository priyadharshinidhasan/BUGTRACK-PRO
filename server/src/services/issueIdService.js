const { Counter, Organization } = require('../models');

// Atomic increment: two concurrent requests can never receive the same sequence number.
async function nextIssueKey(organizationId) {
  const counter = await Counter.findOneAndUpdate(
    { organization: organizationId, name: 'issue' },
    { $inc: { seq: 1 } },
    { new: true, upsert: true, setDefaultsOnInsert: true },
  );
  const org = await Organization.findById(organizationId).select('issuePrefix');
  const prefix = (org && org.issuePrefix) || 'BT';
  return `${prefix}-${String(counter.seq).padStart(3, '0')}`;
}
module.exports = { nextIssueKey };
