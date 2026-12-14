const { ROLES, TRANSITIONS, ROLE_TRANSITIONS } = require('../config/constants');

function canTransition(role, from, to) {
  if (!(TRANSITIONS[from] || []).includes(to)) return false;
  if (role === ROLES.ADMIN || role === ROLES.PM) return true;
  return (ROLE_TRANSITIONS[role] || []).includes(`${from}>${to}`);
}
const allowedTransitions = (role, from) => (TRANSITIONS[from] || []).filter((to) => canTransition(role, from, to));

module.exports = { canTransition, allowedTransitions };
