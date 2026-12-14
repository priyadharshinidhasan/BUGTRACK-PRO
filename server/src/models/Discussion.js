const { Schema, model } = require('mongoose');

const replySchema = new Schema({
  author: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  body: { type: String, required: true, trim: true, minlength: 1, maxlength: 5000 },
  mentions: [{ type: Schema.Types.ObjectId, ref: 'User' }],
  editedAt: Date,
}, { timestamps: true });

const discussionSchema = new Schema({
  project: { type: Schema.Types.ObjectId, ref: 'Project', required: true },
  organization: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
  title: { type: String, required: true, trim: true, minlength: 3, maxlength: 200 },
  body: { type: String, required: true, trim: true, minlength: 1, maxlength: 8000 },
  author: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  mentions: [{ type: Schema.Types.ObjectId, ref: 'User' }],
  replies: [replySchema],
  editedAt: Date,
  lastActivityAt: { type: Date, default: Date.now },
}, { timestamps: true });

discussionSchema.index({ organization: 1, project: 1, lastActivityAt: -1 });
module.exports = model('Discussion', discussionSchema);
