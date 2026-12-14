const { Schema, model } = require('mongoose');
const { ISSUE_TYPES, PRIORITIES, STATUSES, LINK_TYPES } = require('../config/constants');

const attachmentSchema = new Schema({
  filename: { type: String, required: true },       // random name on disk
  originalName: { type: String, required: true },
  mimetype: String,
  size: Number,
  uploadedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  uploadedAt: { type: Date, default: Date.now },
});

const issueSchema = new Schema({
  issueKey: { type: String, required: true },
  title: { type: String, required: true, trim: true, minlength: 3, maxlength: 200 },
  description: { type: String, trim: true, maxlength: 10000, default: '' },
  project: { type: Schema.Types.ObjectId, ref: 'Project', required: true },
  organization: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
  type: { type: String, enum: ISSUE_TYPES, default: 'Bug' },
  priority: { type: String, enum: PRIORITIES, default: 'Medium' },
  status: { type: String, enum: STATUSES, default: 'Open' },
  category: { type: String, trim: true, maxlength: 60, default: '' },
  labels: { type: [{ type: String, trim: true, maxlength: 30 }], default: [] },
  reporter: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  assignee: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  dueDate: Date,
  estimatedEffort: { type: Number, min: 0, max: 10000 },   // hours
  actualEffort: { type: Number, min: 0, max: 10000 },      // hours
  environment: { type: String, trim: true, maxlength: 500, default: '' },
  reproductionSteps: { type: String, trim: true, maxlength: 5000, default: '' },
  expectedResult: { type: String, trim: true, maxlength: 2000, default: '' },
  actualResult: { type: String, trim: true, maxlength: 2000, default: '' },
  attachments: [attachmentSchema],
  watchers: [{ type: Schema.Types.ObjectId, ref: 'User' }],
  // Sprint / release membership is stored here only (single source of truth).
  sprint: { type: Schema.Types.ObjectId, ref: 'Sprint', default: null },
  release: { type: Schema.Types.ObjectId, ref: 'Release', default: null },
  parent: { type: Schema.Types.ObjectId, ref: 'Issue', default: null },
  links: [{
    _id: false,
    issue: { type: Schema.Types.ObjectId, ref: 'Issue', required: true },
    type: { type: String, enum: LINK_TYPES, required: true },
  }],
  // SLA
  slaPolicy: { type: Schema.Types.ObjectId, ref: 'SLAPolicy', default: null },
  responseDeadline: Date,
  resolutionDeadline: Date,
  firstResponseAt: Date,
  resolvedAt: Date,
  reopenCount: { type: Number, default: 0 },
  notified: { responseBreach: Boolean, resolutionBreach: Boolean, dueSoon: Boolean, overdue: Boolean },
}, { timestamps: true });

issueSchema.index({ organization: 1, issueKey: 1 }, { unique: true });
issueSchema.index({ organization: 1, project: 1, status: 1, priority: 1 });
issueSchema.index({ organization: 1, assignee: 1, status: 1 });
issueSchema.index({ organization: 1, reporter: 1, createdAt: -1 });
issueSchema.index({ organization: 1, dueDate: 1 });
issueSchema.index({ organization: 1, createdAt: -1 });
issueSchema.index({ organization: 1, resolvedAt: -1 });
issueSchema.index({ sprint: 1 });
issueSchema.index({ release: 1 });
issueSchema.index({ title: 'text', description: 'text' });

module.exports = model('Issue', issueSchema);
