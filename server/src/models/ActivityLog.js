const { Schema, model } = require('mongoose');

const activityLogSchema = new Schema({
  actor: { type: Schema.Types.ObjectId, ref: 'User' },
  action: { type: String, required: true },
  entityType: { type: String, required: true },
  entityId: { type: Schema.Types.ObjectId },
  project: { type: Schema.Types.ObjectId, ref: 'Project' },
  summary: { type: String, maxlength: 300 },
  changes: { type: Schema.Types.Mixed },
  organization: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
}, { timestamps: { createdAt: true, updatedAt: false } });

activityLogSchema.index({ organization: 1, createdAt: -1 });
activityLogSchema.index({ entityType: 1, entityId: 1, createdAt: -1 });
activityLogSchema.index({ organization: 1, project: 1, createdAt: -1 });
activityLogSchema.index({ organization: 1, actor: 1, createdAt: -1 });

// Audit records are append-only through the application.
const blocked = function blockMutation(next) { next(new Error('Audit records are immutable')); };
['updateOne', 'updateMany', 'findOneAndUpdate', 'findOneAndDelete', 'findOneAndReplace', 'deleteOne', 'deleteMany', 'replaceOne']
  .forEach((op) => activityLogSchema.pre(op, blocked));
activityLogSchema.pre('save', function immutableSave(next) {
  if (!this.isNew) return next(new Error('Audit records are immutable'));
  return next();
});

module.exports = model('ActivityLog', activityLogSchema);
