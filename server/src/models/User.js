const { Schema, model } = require('mongoose');
const { ROLE_LIST, ROLES } = require('../config/constants');

const userSchema = new Schema({
  name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
  email: { type: String, required: true, lowercase: true, trim: true, match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/ },
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, enum: ROLE_LIST, default: ROLES.QA, required: true },
  avatar: { type: String, trim: true, maxlength: 500, default: '' },
  organization: { type: Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
  isActive: { type: Boolean, default: true },
  lastLoginAt: Date,
  passwordChangedAt: { type: Date, select: false },
  passwordResetTokenHash: { type: String, select: false },
  passwordResetExpires: { type: Date, select: false },
  notificationPrefs: {
    type: Map, of: Boolean,
    default: () => ({ assignment: true, status_change: true, priority_change: true, comment: true, mention: true, sla: true, sprint_release: true, deadline: true }),
  },
}, { timestamps: true });

userSchema.index({ email: 1 }, { unique: true });
userSchema.index({ organization: 1, role: 1, isActive: 1 });

userSchema.methods.toSafe = function toSafe() {
  return {
    id: this._id, name: this.name, email: this.email, role: this.role, avatar: this.avatar,
    organization: this.organization, isActive: this.isActive, lastLoginAt: this.lastLoginAt,
    createdAt: this.createdAt, notificationPrefs: this.notificationPrefs ? Object.fromEntries(this.notificationPrefs) : {},
  };
};

module.exports = model('User', userSchema);
