const mongoose = require('mongoose');
const ApiError = require('./ApiError');

const escapeRegex = (s = '') => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').slice(0, 100);
const isId = (v) => typeof v === 'string' && mongoose.isValidObjectId(v) && String(new mongoose.Types.ObjectId(v)) === v;
const oid = (v) => new mongoose.Types.ObjectId(String(v));

function assertId(v, label = 'id') {
  if (!isId(v)) throw ApiError.badRequest(`Invalid ${label}`);
  return v;
}
const csvList = (v) => (typeof v === 'string' && v.length ? v.split(',').map((x) => x.trim()).filter(Boolean) : []);

function parseRange(query = {}, defaultDays = 30) {
  const now = new Date();
  let from; let to = now;
  if (query.from || query.to) {
    from = query.from ? new Date(query.from) : new Date(now.getTime() - defaultDays * 864e5);
    to = query.to ? new Date(query.to) : now;
    if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) throw ApiError.badRequest('Invalid date range');
    if (query.to && /^\d{4}-\d{2}-\d{2}$/.test(query.to)) to = new Date(to.getTime() + 864e5 - 1);
    if (from > to) throw ApiError.badRequest('Start date must be before end date');
  } else {
    const days = Math.min(Math.max(parseInt(query.days, 10) || defaultDays, 1), 730);
    from = new Date(now.getTime() - days * 864e5);
  }
  return { from, to };
}

module.exports = { escapeRegex, isId, oid, assertId, csvList, parseRange };
