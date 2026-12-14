// Small shared helper to avoid importing activityController into dashboard (keeps dependencies one-directional).
const { scopedFilter } = require('./activityController');
module.exports = { activityFilter: (user, q) => scopedFilter(user, q) };
