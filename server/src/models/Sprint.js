const { Schema, model } = require('mongoose');
const { SPRINT_STATUSES } = require('../config/constants');

const sprintSchema = new Schema({
  name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
  goal: { type: String, trim: true, maxlength: 500, default: '' },
  project: { type: Schema.Types.ObjectId, ref: 'Project', required: true },
  organization: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
  startDate: { type: Date, required: true },
  endDate: { type: Date, required: true },
  status: { type: String, enum: SPRINT_STATUSES, default: 'Planned' },
  members: [{ type: Schema.Types.ObjectId, ref: 'User' }],
  createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  startedAt: Date,
  completedAt: Date,
  // Snapshots recorded at start/complete so history and burndown stay honest.
  scopeAtStart: Number,
  summary: { total: Number, completed: Number, incomplete: Number },
}, { timestamps: true });

sprintSchema.index({ organization: 1, project: 1, status: 1 });
sprintSchema.pre('validate', function checkDates(next) {
  if (this.startDate && this.endDate && this.endDate <= this.startDate) this.invalidate('endDate', 'End date must be after start date');
  next();
});
module.exports = model('Sprint', sprintSchema);
