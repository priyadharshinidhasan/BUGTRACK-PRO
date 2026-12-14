const { Schema, model } = require('mongoose');
const { PROJECT_STATUSES, PRIORITIES } = require('../config/constants');

const projectSchema = new Schema({
  name: { type: String, required: true, trim: true, minlength: 2, maxlength: 120 },
  projectKey: { type: String, required: true, uppercase: true, trim: true, match: /^[A-Z][A-Z0-9]{1,5}$/ },
  description: { type: String, trim: true, maxlength: 4000, default: '' },
  owner: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  members: [{ type: Schema.Types.ObjectId, ref: 'User' }],
  startDate: Date,
  endDate: Date,
  status: { type: String, enum: PROJECT_STATUSES, default: 'Planning' },
  priority: { type: String, enum: PRIORITIES, default: 'Medium' },
  organization: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
  archivedAt: Date,
}, { timestamps: true });

projectSchema.index({ organization: 1, projectKey: 1 }, { unique: true });
projectSchema.index({ organization: 1, status: 1, updatedAt: -1 });
projectSchema.index({ organization: 1, members: 1 });
projectSchema.index({ organization: 1, owner: 1 });
projectSchema.pre('validate', function checkDates(next) {
  if (this.startDate && this.endDate && this.endDate < this.startDate) this.invalidate('endDate', 'End date must be after start date');
  next();
});

module.exports = model('Project', projectSchema);
