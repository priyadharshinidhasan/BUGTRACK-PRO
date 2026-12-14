const { z } = require('zod');
const mongoose = require('mongoose');

const objectId = z.string().refine((v) => mongoose.isValidObjectId(v) && String(new mongoose.Types.ObjectId(v)) === v, 'Invalid id');
const optionalDate = z.preprocess((v) => (v === '' || v === null ? undefined : v), z.coerce.date().optional());
const nullableDate = z.preprocess((v) => (v === '' ? null : v), z.coerce.date().nullable().optional());
const idParam = z.object({ id: objectId });
const str = (min, max, label = 'Value') => z.string({ required_error: `${label} is required`, invalid_type_error: `${label} must be text` }).trim().min(min, `${label} must be at least ${min} characters`).max(max, `${label} must be at most ${max} characters`);

module.exports = { z, objectId, optionalDate, nullableDate, idParam, str };
