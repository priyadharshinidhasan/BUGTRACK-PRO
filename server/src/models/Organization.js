const { Schema, model } = require('mongoose');

const organizationSchema = new Schema({
  name: { type: String, required: true, trim: true, maxlength: 120 },
  description: { type: String, trim: true, maxlength: 1000, default: '' },
  issuePrefix: { type: String, uppercase: true, trim: true, default: 'BT', match: /^[A-Z]{2,5}$/ },
  settings: {
    publicRegistration: { type: Boolean, default: false },
    defaultProjectStatus: { type: String, enum: ['Planning', 'Active'], default: 'Planning' },
    defaultIssueType: { type: String, default: 'Bug' },
    categories: { type: [String], default: ['Frontend', 'Backend', 'Database', 'Infrastructure', 'Security', 'Documentation'] },
    timezone: { type: String, default: 'UTC' },
  },
}, { timestamps: true });

module.exports = model('Organization', organizationSchema);
