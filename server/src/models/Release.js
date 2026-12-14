const { Schema, model } = require('mongoose');
const { RELEASE_STATUSES } = require('../config/constants');

const releaseSchema = new Schema({
  version: { type: String, required: true, trim: true, maxlength: 40 },
  name: { type: String, trim: true, maxlength: 120, default: '' },
  description: { type: String, trim: true, maxlength: 2000, default: '' },
  project: { type: Schema.Types.ObjectId, ref: 'Project', required: true },
  organization: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
  releaseDate: Date,
  status: { type: String, enum: RELEASE_STATUSES, default: 'Planned' },
  releaseNotes: { type: String, maxlength: 20000, default: '' },
  createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  completedAt: Date,
}, { timestamps: true });

releaseSchema.index({ organization: 1, project: 1, version: 1 }, { unique: true });
module.exports = model('Release', releaseSchema);
