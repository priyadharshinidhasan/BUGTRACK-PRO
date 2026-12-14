function ok(res, data = null, message = 'Operation completed successfully', status = 200, extra = {}) {
  return res.status(status).json({ success: true, message, data, ...extra });
}
const created = (res, data, message = 'Created successfully') => ok(res, data, message, 201);
module.exports = { ok, created };
