const { ZodError } = require('zod');
const { env } = require('../config/env');
const ApiError = require('../utils/ApiError');

const notFound = (req, res, next) => next(ApiError.notFound(`Route not found: ${req.method} ${req.originalUrl.split('?')[0]}`));

// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  let status = 500;
  let message = 'Something went wrong on our side. Please try again.';
  let details;

  if (err instanceof ApiError) {
    status = err.statusCode; message = err.message; details = err.details;
  } else if (err instanceof ZodError) {
    status = 400; message = 'Validation failed'; details = err.issues.map((i) => ({ field: i.path.join('.'), message: i.message }));
  } else if (err.name === 'ValidationError' && err.errors) {
    status = 400; details = Object.values(err.errors).map((e) => ({ field: e.path, message: e.message }));
    message = details[0] ? `${details[0].field}: ${details[0].message}` : 'Validation failed';
  } else if (err.name === 'CastError') {
    status = 400; message = `Invalid ${err.path || 'identifier'}`;
  } else if (err.code === 11000) {
    status = 409;
    const field = Object.keys(err.keyPattern || {}).filter((k) => k !== 'organization' && k !== 'project').pop() || 'value';
    message = `A record with this ${field} already exists`;
  } else if (err.name === 'MulterError') {
    status = 400; message = err.code === 'LIMIT_FILE_SIZE' ? `File is too large (max ${env.maxUploadMb} MB)` : 'File upload failed';
  } else if (err.type === 'entity.parse.failed') {
    status = 400; message = 'Malformed JSON body';
  } else if (err.message === 'Audit records are immutable') {
    status = 403; message = err.message;
  } else if (err.message && err.message.startsWith('Unsupported file type')) {
    status = 400; message = err.message;
  }

  if (status >= 500 && !env.isTest) console.error('[error]', err);
  const body = { success: false, message };
  if (details) body.errors = details;
  res.status(status).json(body);
};

module.exports = { notFound, errorHandler };
