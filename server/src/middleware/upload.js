const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const multer = require('multer');
const { env } = require('../config/env');

const ALLOWED = {
  'image/png': '.png', 'image/jpeg': '.jpg', 'image/gif': '.gif', 'image/webp': '.webp',
  'application/pdf': '.pdf', 'text/plain': '.txt', 'text/csv': '.csv', 'application/json': '.json',
};
const uploadRoot = path.resolve(env.uploadDir);
fs.mkdirSync(uploadRoot, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadRoot),
  // Never trust the client filename: random name + extension derived from the validated MIME type.
  filename: (req, file, cb) => cb(null, `${crypto.randomBytes(16).toString('hex')}${ALLOWED[file.mimetype] || ''}`),
});
const upload = multer({
  storage,
  limits: { fileSize: env.maxUploadMb * 1024 * 1024, files: 5 },
  fileFilter: (req, file, cb) => (ALLOWED[file.mimetype] ? cb(null, true) : cb(new Error('Unsupported file type. Allowed: PNG, JPG, GIF, WEBP, PDF, TXT, CSV, JSON'))),
});
module.exports = { upload, uploadRoot };
