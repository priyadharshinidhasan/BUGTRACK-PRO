const { Schema, model } = require('mongoose');

const savedFilterSchema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  organization: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
  name: { type: String, required: true, trim: true, minlength: 1, maxlength: 60 },
  scope: { type: String, enum: ['issues'], default: 'issues' },
  filters: { type: Map, of: String, default: {} },
}, { timestamps: true });

savedFilterSchema.index({ user: 1, scope: 1, name: 1 }, { unique: true });
module.exports = model('SavedFilter', savedFilterSchema);
