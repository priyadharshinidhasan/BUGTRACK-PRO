const { Schema, model } = require('mongoose');
const { PRIORITIES } = require('../config/constants');

const slaPolicySchema = new Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  priority: { type: String, enum: PRIORITIES, required: true },
  responseTarget: { type: Number, required: true, min: 1 },
  responseUnit: { type: String, enum: ['minutes', 'hours', 'days'], default: 'hours' },
  resolutionTarget: { type: Number, required: true, min: 1 },
  resolutionUnit: { type: String, enum: ['minutes', 'hours', 'days'], default: 'hours' },
  // Only calendar time is implemented. Business-hours calculation is a documented future improvement.
  calendarType: { type: String, enum: ['calendar'], default: 'calendar' },
  organization: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
  isActive: { type: Boolean, default: true },
}, { timestamps: true });

slaPolicySchema.index({ organization: 1, priority: 1, isActive: 1 });
module.exports = model('SLAPolicy', slaPolicySchema);
