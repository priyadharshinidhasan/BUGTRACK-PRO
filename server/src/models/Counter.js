const { Schema, model } = require('mongoose');
// Atomic per-organisation sequence used for issue keys (BT-001 ...).
const counterSchema = new Schema({
  organization: { type: Schema.Types.ObjectId, required: true },
  name: { type: String, required: true },
  seq: { type: Number, default: 0 },
});
counterSchema.index({ organization: 1, name: 1 }, { unique: true });
module.exports = model('Counter', counterSchema);
