const { Schema, model } = require('mongoose');

const commentSchema = new Schema({
  issue: { type: Schema.Types.ObjectId, ref: 'Issue', required: true },
  author: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  content: { type: String, required: true, trim: true, minlength: 1, maxlength: 5000 },
  parentComment: { type: Schema.Types.ObjectId, ref: 'Comment', default: null },
  mentions: [{ type: Schema.Types.ObjectId, ref: 'User' }],
  attachments: [{ type: String }],
  editedAt: Date,
}, { timestamps: true });

commentSchema.index({ issue: 1, createdAt: 1 });
module.exports = model('Comment', commentSchema);
