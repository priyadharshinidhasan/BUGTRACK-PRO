const { Schema, model } = require('mongoose');
const { NOTIFICATION_TYPES } = require('../config/constants');

const notificationSchema = new Schema({
  recipient: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  actor: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  type: { type: String, enum: NOTIFICATION_TYPES, required: true },
  message: { type: String, required: true, maxlength: 500 },
  relatedEntityType: { type: String, enum: ['Issue', 'Project', 'Sprint', 'Release', 'Discussion'] },
  relatedEntityId: { type: Schema.Types.ObjectId },
  project: { type: Schema.Types.ObjectId, ref: 'Project' },
  isRead: { type: Boolean, default: false },
}, { timestamps: { createdAt: true, updatedAt: false } });

notificationSchema.index({ recipient: 1, isRead: 1, createdAt: -1 });
module.exports = model('Notification', notificationSchema);
