// Strips keys that could be interpreted as MongoDB operators ($...) or nested paths (a.b).
function clean(value) {
  if (Array.isArray(value)) return value.map(clean);
  if (value && typeof value === 'object' && !(value instanceof Date)) {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      if (k.startsWith('$') || k.includes('.')) continue;
      out[k] = clean(v);
    }
    return out;
  }
  return value;
}
module.exports = (req, res, next) => {
  if (req.body) req.body = clean(req.body);
  if (req.query) { const q = clean(req.query); Object.keys(req.query).forEach((k) => delete req.query[k]); Object.assign(req.query, q); }
  if (req.params) req.params = clean(req.params);
  next();
};
